import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { Route } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { cfaModuleFlashcardsPath, cfaModulePath, ROUTES } from '@/config/routes';
import { signedFetch } from '@/lib/signedFetch';
import { getToday } from '@/utils/calendarDay';
import { ModuleContent } from '@features/cfa/pages/ModulePage/components/ModuleContent';

import { useFlashcardStore } from '../store/flashcardStore';

import { makeCard, makeMemory, makeTrap } from './fixtures';
import { createFakeApi, renderFlashcards } from './renderFlashcards';

vi.mock('@/lib/signedFetch', () => ({ signedFetch: vi.fn() }));
vi.mock('@/components/layout/GlobalHeader', () => ({ GlobalHeader: () => null }));
vi.mock('@features/cfa/pages/ModulePage/components/MainContent', () => ({
  MainContent: () => <p>The notes</p>,
}));

const today = getToday();
const CARDS = [
  ...Array.from({ length: 11 }, (_, i) => makeCard(`c${i}`)),
  makeTrap('trap', { losId: 'gone' }),
];
const heading = () => screen.findByRole('heading', { level: 1 });
const store = () => useFlashcardStore.getState();

const remember = (memories) => {
  localStorage.setItem('1lasthour-flashcards:quant.tvm', JSON.stringify(memories));
  store().reload();
};
const fresh = (overrides) =>
  makeMemory({ firstDay: today - 9, lastDay: today - 1, dueDay: today + 4, ...overrides });

const useApi = (cardsByModule = { 'quant.tvm': CARDS }) => {
  const api = createFakeApi(cardsByModule);
  signedFetch.mockImplementation(api.fetch);
  return api;
};

beforeEach(() => {
  window.scrollTo = vi.fn();
  localStorage.clear();
  store().reload();
});

describe('FlashcardsPage', () => {
  it('says so when there are no cards yet', async () => {
    useApi({});
    renderFlashcards(ROUTES.FLASHCARDS);
    expect(await heading()).toHaveTextContent('Flashcards are on their way');
  });

  it('sends a new student to choose a module', async () => {
    useApi();
    renderFlashcards(ROUTES.FLASHCARDS);
    expect(await heading()).toHaveTextContent('Remember what you read');
    expect(screen.getByRole('link', { name: 'Open Module tvm' })).toHaveAttribute(
      'href',
      cfaModuleFlashcardsPath('quant', 'tvm')
    );
  });

  it('starts a set that fits the time the student has', async () => {
    const user = userEvent.setup();
    useApi();
    remember({ c0: fresh({ dueDay: today }) });
    renderFlashcards(ROUTES.FLASHCARDS);
    expect(await heading()).toHaveTextContent('11 cards to refresh today');
    await user.click(screen.getByRole('radio', { name: /2 min/ }));
    await user.click(screen.getByRole('button', { name: 'Start 4 cards' }));
    expect(screen.getByLabelText('Address')).toHaveTextContent(ROUTES.FLASHCARDS_STUDY);
    expect(store().studySet.cards).toHaveLength(4);
    expect(await heading()).toHaveTextContent('Question c0');
  });

  it('welcomes a student back after a break without blame', async () => {
    useApi();
    remember({ c0: fresh({ lastDay: today - 30, dueDay: today - 20 }) });
    renderFlashcards(ROUTES.FLASHCARDS);
    expect(await screen.findByText(/away for 30 days. That’s fine/)).toBeInTheDocument();
  });

  it('offers practice when nothing is due', async () => {
    const user = userEvent.setup();
    useApi();
    remember(Object.fromEntries(CARDS.map((card) => [card.id, fresh()])));
    renderFlashcards(ROUTES.FLASHCARDS);
    expect(await heading()).toHaveTextContent('Nothing to refresh today');
    await user.click(screen.getByRole('button', { name: 'Practise anyway' }));
    expect(store().studySet.cards).toHaveLength(10);
  });

  it('returns to an unfinished set, or drops it', async () => {
    const user = userEvent.setup();
    useApi();
    remember({ c0: fresh({ dueDay: today }) });
    store().startSet(CARDS.slice(0, 3));
    renderFlashcards(ROUTES.FLASHCARDS);
    expect(await heading()).toHaveTextContent('Pick up where you stopped');
    expect(screen.getByRole('link', { name: 'Continue' })).toHaveAttribute(
      'href',
      ROUTES.FLASHCARDS_STUDY
    );
    await user.click(screen.getByRole('button', { name: 'Start a new set' }));
    expect(await heading()).toHaveTextContent('to refresh today');
  });

  it('collects studied traps for the last hour', async () => {
    const user = userEvent.setup();
    useApi();
    remember({ trap: fresh(), c0: fresh() });
    renderFlashcards(ROUTES.FLASHCARDS);
    await user.click(await screen.findByRole('button', { name: 'Try it now' }));
    expect(store().studySet.cards).toEqual([{ id: 'trap', moduleRef: 'quant.tvm' }]);
  });

  it('recovers from a failed load', async () => {
    const user = userEvent.setup();
    const api = useApi();
    api.isDown = true;
    renderFlashcards(ROUTES.FLASHCARDS);
    expect(await heading()).toHaveTextContent("We couldn't load your cards");
    api.isDown = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(/Remember what/)).toBeInTheDocument();
  });

  it('carries on with the modules that did load', async () => {
    const api = useApi({ 'quant.tvm': CARDS, 'quant.other': [makeCard('o')] });
    api.failing.add('quant.other');
    localStorage.setItem('1lasthour-flashcards:quant.other', JSON.stringify({ o: fresh() }));
    remember({ c0: fresh({ dueDay: today }) });
    renderFlashcards(ROUTES.FLASHCARDS);
    expect(await heading()).toHaveTextContent('11 cards to refresh today');
    expect(screen.getByRole('alert')).toHaveTextContent("Some cards didn't load");
  });
});

describe('Flashcards in a module', () => {
  const learningOutcomes = [{ id: 'tvm-a', title: 'Present value' }];
  const openModule = (path) =>
    renderFlashcards(
      path,
      <Route
        path="/cfa/level-1/:topicId/:moduleId"
        element={
          <ModuleContent
            topicId="quant"
            moduleId="tvm"
            hasLOSData
            moduleData={{ learningOutcomes }}
          />
        }
      />
    );

  it('opens from the notes and shows cards by learning outcome', async () => {
    const user = userEvent.setup();
    useApi();
    remember({ c0: fresh() });
    openModule(cfaModulePath('quant', 'tvm'));
    expect(screen.getByText('The notes')).toBeInTheDocument();
    await user.click(await screen.findByRole('link', { name: 'Flashcards' }));

    const outcome = (await screen.findByRole('heading', { name: 'Present value' })).closest('li');
    expect(within(outcome).getByText('10 new, 1 fresh')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'More cards' })).toBeInTheDocument();

    await user.click(within(outcome).getByRole('button', { name: /^Question c0/ }));
    await user.click(screen.getByRole('button', { name: 'Practise this card' }));
    expect(store().studySet.cards).toEqual([{ id: 'c0', moduleRef: 'quant.tvm' }]);
  });

  it('continues a set in progress instead of replacing it', async () => {
    useApi();
    store().startSet(CARDS.slice(0, 2));
    openModule(cfaModuleFlashcardsPath('quant', 'tvm'));
    expect(await screen.findByRole('link', { name: 'Continue your set' })).toBeInTheDocument();
    expect(screen.getByText('0 of 2 cards finished')).toBeInTheDocument();
  });

  it.each([
    ['the module has no cards', { 'quant.other': [makeCard('o')] }, false],
    ['the list of flashcards fails', undefined, true],
  ])('shows the notes when %s', async (_name, cardsByModule, isDown) => {
    useApi(cardsByModule).isDown = isDown;
    openModule(cfaModuleFlashcardsPath('quant', 'tvm'));
    await vi.waitFor(() => expect(signedFetch).toHaveBeenCalled());
    expect(await screen.findByText('The notes')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Flashcards' })).not.toBeInTheDocument();
  });
});
