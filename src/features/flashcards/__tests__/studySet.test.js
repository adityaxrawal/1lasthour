import { describe, expect, it } from 'vitest';

import { GRADE } from '../constants/flashcardConstants';
import { addAnswer, createStudySet, getSetProgress, removeLastAnswer } from '../utils/studySet';

import { makeCard } from './fixtures';

const IDS = ['a', 'b', 'c', 'd', 'e'];
const start = (ids = IDS) =>
  createStudySet(
    's',
    ids.map((id) => makeCard(id))
  );
const answerCurrent = (set, grade) =>
  addAnswer(set, { cardId: getSetProgress(set).currentId, grade });

describe('study set', () => {
  it('holds each card once', () => {
    expect(start(['a', 'b', 'a']).cards.map((card) => card.id)).toEqual(['a', 'b']);
  });

  it('walks through the cards and then completes', () => {
    let set = start();
    const seen = [];
    while (!getSetProgress(set).isComplete) {
      seen.push(getSetProgress(set).currentId);
      set = answerCurrent(set, GRADE.GOOD);
    }
    expect(seen).toEqual(IDS);
    expect(getSetProgress(set)).toMatchObject({ doneCount: 5, total: 5, currentId: null });
  });

  it('brings a missed card back after three others', () => {
    let set = answerCurrent(start(), GRADE.AGAIN);
    const seen = [];
    for (let i = 0; i < 4; i++) {
      seen.push(getSetProgress(set).currentId);
      set = answerCurrent(set, GRADE.GOOD);
    }
    expect(seen).toEqual(['b', 'c', 'd', 'a']);
  });

  it('rests a card after its third miss, so a set always ends', () => {
    let set = start(['a']);
    for (let i = 0; i < 3; i++) {
      expect(getSetProgress(set).isComplete).toBe(false);
      set = answerCurrent(set, GRADE.AGAIN);
    }
    expect(getSetProgress(set)).toMatchObject({ isComplete: true, missesById: { a: 3 } });
  });

  it('goes back one step on undo, while the turn keeps rising', () => {
    const answered = answerCurrent(answerCurrent(start(), GRADE.AGAIN), GRADE.GOOD);
    const undone = removeLastAnswer(answered);
    expect(getSetProgress(undone).currentId).toBe('b');
    expect(undone.turn).toBe(3);
  });

  it('passes over cards that no longer exist', () => {
    const set = answerCurrent(start(), GRADE.GOOD);
    const progress = getSetProgress(set, (id) => id !== 'a' && id !== 'b');
    expect(progress).toMatchObject({ currentId: 'c', total: 3, doneCount: 0 });
  });
});
