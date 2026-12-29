import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GRADE } from '../constants/flashcardConstants';
import { getSetProgress } from '../utils/studySet';

import { DAY, makeCard, makeMemory, TODAY } from './fixtures';

const MODULE_KEY = '1lasthour-flashcards:quant.tvm';
const SET_KEY = '1lasthour-flashcards-set';
const CARDS = ['a', 'b', 'c'].map((id) => makeCard(id));

/** Every call is a new tab: its own store over the same storage. */
async function openTab() {
  vi.resetModules();
  const { useFlashcardStore } = await import('../store/flashcardStore');
  return useFlashcardStore;
}

const getTurn = (store) => {
  const { id: setId, turn } = store.getState().studySet;
  return { setId, turn };
};

const answer = (store, grade = GRADE.GOOD, at = getTurn(store)) => {
  const { studySet, answerCard } = store.getState();
  const { currentId } = getSetProgress(studySet);
  answerCard({ ...at, card: CARDS.find((card) => card.id === currentId), grade, ...DAY });
};

const readMemories = () => JSON.parse(localStorage.getItem(MODULE_KEY)) ?? {};

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('flashcardStore', () => {
  it('saves an answer so that a reload carries on from it', async () => {
    const tab = await openTab();
    tab.getState().startSet(CARDS);
    answer(tab);

    const reloaded = (await openTab()).getState();
    expect(getSetProgress(reloaded.studySet)).toMatchObject({ currentId: 'b', doneCount: 1 });
    expect(reloaded.memories.a).toMatchObject({ reps: 1, lastDay: TODAY });
    expect(reloaded.startedModuleRefs).toEqual(['quant.tvm']);
  });

  it('does not start an empty set', async () => {
    const tab = await openTab();
    tab.getState().startSet([]);
    expect(tab.getState().studySet).toBeNull();
  });

  it('counts a repeated answer for the same turn once', async () => {
    const tab = await openTab();
    tab.getState().startSet(CARDS);
    const at = getTurn(tab);
    answer(tab, GRADE.GOOD, at);
    answer(tab, GRADE.GOOD, at);
    expect(tab.getState().studySet.answers).toHaveLength(1);
    expect(readMemories()).not.toHaveProperty('b');
  });

  it('ignores a stale answer from another tab and shows it the latest set', async () => {
    const first = await openTab();
    first.getState().startSet(CARDS);
    const second = await openTab();
    answer(first);
    answer(second);
    expect(second.getState().studySet.answers).toHaveLength(1);
    expect(getSetProgress(second.getState().studySet).currentId).toBe('b');
  });

  it('ignores an answer to a set that another tab replaced', async () => {
    const first = await openTab();
    first.getState().startSet(CARDS);
    const second = await openTab();
    second.getState().startSet([CARDS[2]]);
    answer(first);
    expect(first.getState().studySet.cards).toHaveLength(1);
    expect(readMemories()).toEqual({});
  });

  it('keeps what another tab learned in the same module', async () => {
    const tab = await openTab();
    tab.getState().startSet(CARDS);
    localStorage.setItem(MODULE_KEY, JSON.stringify({ z: makeMemory() }));
    answer(tab);
    expect(Object.keys(readMemories()).sort()).toEqual(['a', 'z']);
  });

  it('puts a card back exactly as it was on undo', async () => {
    const before = makeMemory({ dueDay: TODAY });
    localStorage.setItem(MODULE_KEY, JSON.stringify({ a: before }));
    const tab = await openTab();
    tab.getState().startSet(CARDS);
    answer(tab, GRADE.AGAIN);
    expect(readMemories().a.lapses).toBe(1);
    tab.getState().undoAnswer(getTurn(tab));
    expect(readMemories().a).toEqual(before);
    expect(getSetProgress(tab.getState().studySet).currentId).toBe('a');
  });

  it('forgets a new card on undo, and undoes once per press', async () => {
    const tab = await openTab();
    tab.getState().startSet(CARDS);
    answer(tab);
    answer(tab);
    const at = getTurn(tab);
    tab.getState().undoAnswer(at);
    tab.getState().undoAnswer(at);
    expect(Object.keys(readMemories())).toEqual(['a']);
    tab.getState().undoAnswer(getTurn(tab));
    tab.getState().undoAnswer(getTurn(tab));
    expect(localStorage.getItem(MODULE_KEY)).toBeNull();
  });

  it('does not change dates when a fresh card is practised or repeated', async () => {
    const fresh = makeMemory();
    localStorage.setItem(MODULE_KEY, JSON.stringify({ a: fresh }));
    const tab = await openTab();
    tab.getState().startSet([CARDS[0]]);
    answer(tab, GRADE.AGAIN);
    answer(tab, GRADE.GOOD);
    expect(readMemories().a).toEqual(fresh);
    tab.getState().undoAnswer(getTurn(tab));
    expect(readMemories().a).toEqual(fresh);
  });

  it('follows a card that moved to another module', async () => {
    localStorage.setItem('1lasthour-flashcards:old.place', JSON.stringify({ a: makeMemory() }));
    const tab = await openTab();
    tab.getState().startSet([CARDS[0]]);
    answer(tab);
    expect(readMemories()).toEqual({});
    expect(tab.getState().memories.a).toEqual(makeMemory());
  });

  it('drops only the damaged parts of saved progress', async () => {
    localStorage.setItem(
      MODULE_KEY,
      JSON.stringify({ a: makeMemory(), b: { ...makeMemory(), dueDay: 'soon' }, c: null })
    );
    localStorage.setItem('1lasthour-flashcards:x.y', '{broken');
    localStorage.setItem(SET_KEY, JSON.stringify({ id: 's', turn: 0, cards: 'none' }));
    const state = (await openTab()).getState();
    expect(Object.keys(state.memories)).toEqual(['a']);
    expect(state.studySet).toBeNull();
  });

  it('works for the visit, and says so, when nothing can be saved', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });
    const tab = await openTab();
    tab.getState().startSet(CARDS);
    answer(tab);
    expect(getSetProgress(tab.getState().studySet).currentId).toBe('b');
    expect(tab.getState().isSaved).toBe(false);
  });

  it('leaves a set without losing what was learned', async () => {
    const tab = await openTab();
    tab.getState().startSet(CARDS);
    answer(tab);
    tab.getState().leaveSet();
    expect(tab.getState().studySet).toBeNull();
    expect(tab.getState().memories).toHaveProperty('a');
  });
});
