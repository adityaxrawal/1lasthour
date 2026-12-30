import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ROUTES } from '@/config/routes';
import { signedFetch } from '@/lib/signedFetch';

import { CARD_KIND } from '../constants/flashcardConstants';
import { useFlashcardStore } from '../store/flashcardStore';

import { makeCard, makeTrap } from './fixtures';
import { createFakeApi, renderFlashcards, settle } from './renderFlashcards';

vi.mock('@/lib/signedFetch', () => ({ signedFetch: vi.fn() }));
vi.mock('@/components/layout/GlobalHeader', () => ({ GlobalHeader: () => null }));

const CARDS = [makeCard('a'), makeTrap('b'), makeCard('c')];
const store = () => useFlashcardStore.getState();
const button = (name) => screen.getByRole('button', { name });
const press = (key, init) => fireEvent.keyDown(document.body, { key, ...init });

async function openSet(cards = CARDS, api = createFakeApi({ 'quant.tvm': cards })) {
  signedFetch.mockImplementation(api.fetch);
  store().startSet(cards);
  renderFlashcards(ROUTES.FLASHCARDS_STUDY);
  await screen.findByRole('heading', { level: 1 });
  await settle();
  return api;
}

describe('StudySetPage', () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
    localStorage.clear();
    store().reload();
  });

  it('goes to the flashcards page when there is no set', async () => {
    signedFetch.mockImplementation(createFakeApi({}).fetch);
    renderFlashcards(ROUTES.FLASHCARDS_STUDY);
    expect(screen.getByLabelText('Address')).toHaveTextContent(/^\/flashcards$/);
    await screen.findByText('Flashcards are on their way');
  });

  it('asks, reveals and grades, then finishes with a summary', async () => {
    const user = userEvent.setup();
    await openSet();
    expect(screen.queryByText('Answer a')).not.toBeInTheDocument();
    await user.click(button(/Show answer/));
    expect(screen.getByText('Answer a')).toBeInTheDocument();
    await settle();
    await user.click(button(/Knew it/));

    await settle();
    await user.click(button(/Right one/));
    expect(screen.getByText('Correct')).toBeInTheDocument();
    await settle();
    await user.click(button(/Knew it/));

    await settle();
    await user.click(button(/Show answer/));
    await settle();
    await user.click(button(/Knew it/));

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('3 cards refreshed');
    expect(screen.getByText('You recalled every one the first time.')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Finish for today' }));
    expect(screen.getByLabelText('Address')).toHaveTextContent(/^\/flashcards$/);
  });

  it('ignores the second tap of a double tap', async () => {
    const user = userEvent.setup();
    await openSet();
    await user.click(button(/Show answer/));
    await user.click(button(/Forgot it/));
    expect(store().studySet.answers).toHaveLength(0);
    await settle();
    await user.dblClick(button(/Knew it/));
    expect(store().studySet.answers).toHaveLength(1);
  });

  it('works by keyboard and ignores held keys and browser shortcuts', async () => {
    await openSet();
    press(' ', { repeat: true });
    press('h', { ctrlKey: true });
    expect(button(/Hint/)).toBeInTheDocument();
    press('h');
    expect(screen.getByText('Hint a')).toBeInTheDocument();
    press(' ');
    expect(screen.queryByRole('button', { name: /Knew it/ })).not.toBeInTheDocument();
    await settle();
    press('3');
    expect(store().studySet.answers).toHaveLength(0);
    press('2');
    expect(store().studySet.answers).toMatchObject([{ cardId: 'a', grade: 'hard' }]);

    await settle();
    press('a');
    expect(screen.getByText('A common slip')).toBeInTheDocument();
    expect(button(/Show me again/)).toBeInTheDocument();

    press('u');
    expect(store().studySet.answers).toHaveLength(0);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Question a');
  });

  it('keeps a trap answer final', async () => {
    const user = userEvent.setup();
    await openSet([CARDS[1]]);
    await user.click(button(/Wrong one/));
    await settle();
    await user.click(button(/Right one/));
    expect(screen.queryByRole('button', { name: /Knew it/ })).not.toBeInTheDocument();
    expect(screen.getByText('Your choice')).toBeInTheDocument();
  });

  it('grades by swipe, but not on a short or upward one', async () => {
    const user = userEvent.setup();
    await openSet();
    await user.click(button(/Show answer/));
    await settle();
    const swipe = (x, y = 0) => {
      const face = screen.getByRole('article');
      const at = { pointerType: 'touch', isPrimary: true, pointerId: 1 };
      fireEvent.pointerDown(face, { ...at, clientX: 200, clientY: 200 });
      fireEvent.pointerMove(face, { ...at, clientX: 200 + x, clientY: 200 + y });
      fireEvent.pointerUp(face, { ...at, clientX: 200 + x, clientY: 200 + y });
    };
    swipe(60);
    swipe(100, 180);
    expect(store().studySet.answers).toHaveLength(0);
    swipe(-120);
    expect(store().studySet.answers).toMatchObject([{ grade: 'again' }]);
  });

  it('moves on when another tab answers the same card', async () => {
    await openSet();
    const { studySet, answerCard } = store();
    act(() => {
      const at = { setId: studySet.id, turn: 0, today: 20_000, examDay: null };
      answerCard({ ...at, card: CARDS[0], grade: 'good' });
    });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Question b');
  });

  it('falls back to words when a formula cannot be drawn', async () => {
    const user = userEvent.setup();
    await openSet([
      makeCard('f', { kind: CARD_KIND.FORMULA, latex: '\\frac{1', answer: 'One over n' }),
    ]);
    await user.click(button(/Show answer/));
    expect(screen.getByText('One over n')).toBeInTheDocument();
  });

  it('draws a formula', async () => {
    const user = userEvent.setup();
    await openSet([makeCard('f', { kind: CARD_KIND.FORMULA, latex: '\\frac{1}{n}' })]);
    await user.click(button(/Show answer/));
    expect(document.querySelector('.katex .mfrac')).toBeInTheDocument();
  });

  it('offers another try when cards do not load, and keeps the set', async () => {
    const user = userEvent.setup();
    const api = createFakeApi({ 'quant.tvm': CARDS });
    api.isDown = true;
    await openSet(CARDS, api);
    expect(screen.getByText("We couldn't open these cards")).toBeInTheDocument();
    api.isDown = false;
    await user.click(button('Try again'));
    expect(await screen.findByText('Question a')).toBeInTheDocument();
  });

  it('does not call a set finished while some of its cards are missing', async () => {
    const user = userEvent.setup();
    const cards = [makeCard('a'), makeCard('z', { moduleId: 'other', moduleRef: 'quant.other' })];
    const api = createFakeApi({ 'quant.tvm': [cards[0]], 'quant.other': [cards[1]] });
    api.failing.add('quant.other');
    await openSet(cards, api);
    await user.click(button(/Show answer/));
    await settle();
    await user.click(button(/Knew it/));
    expect(screen.getByText("We couldn't open these cards")).toBeInTheDocument();
    api.failing.clear();
    await user.click(button('Try again'));
    expect(await screen.findByText('Question z')).toBeInTheDocument();
  });

  it('warns when the browser cannot save', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });
    await openSet();
    expect(screen.getByText(/blocking saved data/)).toBeInTheDocument();
    setItem.mockRestore();
    store().leaveSet();
  });
});
