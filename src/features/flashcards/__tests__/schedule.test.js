import { describe, expect, it } from 'vitest';

import { GRADE } from '../constants/flashcardConstants';
import { getFreshness, getRecallChance, isCardDue, scheduleCard } from '../utils/schedule';

import { makeMemory, TODAY } from './fixtures';

const answer = (overrides) =>
  scheduleCard({ memory: null, version: 1, grade: GRADE.GOOD, today: TODAY, ...overrides });

describe('scheduleCard', () => {
  it('brings a new card back later the better it was known', () => {
    const [again, hard, good] = [GRADE.AGAIN, GRADE.HARD, GRADE.GOOD].map(
      (grade) => answer({ grade }).dueDay
    );
    expect(again).toBe(TODAY + 1);
    expect(hard).toBeGreaterThanOrEqual(again);
    expect(good).toBeGreaterThanOrEqual(hard);
  });

  it('lengthens the gap each time a due card is known', () => {
    const first = answer();
    const second = answer({ memory: first, today: first.dueDay });
    expect(second.dueDay - second.lastDay).toBeGreaterThan(first.dueDay - first.lastDay);
    expect(second).toMatchObject({ firstDay: TODAY, reps: 2, lapses: 0 });
  });

  it('counts a lapse and shortens the gap when a card is forgotten', () => {
    const memory = makeMemory({ dueDay: TODAY });
    const result = answer({ memory, grade: GRADE.AGAIN });
    expect(result.lapses).toBe(1);
    expect(result.dueDay - TODAY).toBeLessThan(memory.dueDay - memory.lastDay);
  });

  it('never schedules past the day before the exam', () => {
    const memory = makeMemory({ stability: 200, dueDay: TODAY });
    expect(answer({ memory, examDay: TODAY + 6 }).dueDay).toBe(TODAY + 5);
    expect(answer({ memory, examDay: TODAY + 1 }).dueDay).toBe(TODAY + 1);
  });

  it('ignores an exam that has started', () => {
    const memory = makeMemory({ stability: 200, dueDay: TODAY });
    expect(answer({ memory, examDay: TODAY }).dueDay).toBe(answer({ memory }).dueDay);
  });

  it('survives a clock that was moved back', () => {
    const memory = makeMemory({ lastDay: TODAY + 30, dueDay: TODAY + 40 });
    const result = answer({ memory });
    expect(result.lastDay).toBe(TODAY);
    expect(result.dueDay).toBeGreaterThan(TODAY);
    expect(Number.isFinite(result.stability)).toBe(true);
  });
});

describe('isCardDue', () => {
  const isDue = (memory, context) =>
    isCardDue(makeMemory(memory), { version: 1, today: TODAY, ...context });

  it('follows the due day', () => {
    expect(isDue({ dueDay: TODAY + 1 })).toBe(false);
    expect(isDue({ dueDay: TODAY })).toBe(true);
    expect(isDue({ dueDay: TODAY - 400, lastDay: TODAY - 500 })).toBe(true);
  });

  it('asks again when the content of the card changed', () => {
    expect(isDue({}, { version: 2 })).toBe(true);
  });

  it('allows one day of time zone travel but not a card from the future', () => {
    expect(isDue({ lastDay: TODAY + 1 })).toBe(false);
    expect(isDue({ lastDay: TODAY + 2 })).toBe(true);
  });

  it('shows every card once more in the last week before the exam', () => {
    const examDay = TODAY + 5;
    expect(isDue({ lastDay: TODAY - 5 }, { examDay })).toBe(true);
    expect(isDue({ lastDay: TODAY - 1 }, { examDay })).toBe(false);
    expect(isDue({ lastDay: TODAY - 5 }, { examDay: TODAY + 30 })).toBe(false);
    expect(isDue({ lastDay: TODAY - 5 }, { examDay: TODAY - 1 })).toBe(false);
  });
});

describe('recall chance and freshness', () => {
  it('falls from full to empty as the due day comes', () => {
    const context = { version: 1, today: TODAY };
    expect(getFreshness(makeMemory({ lastDay: TODAY, dueDay: TODAY + 9 }), context)).toBe(1);
    expect(getFreshness(makeMemory(), context)).toBe(0.5);
    expect(getFreshness(makeMemory({ dueDay: TODAY }), context)).toBe(0);
  });

  it('falls with every day that passes', () => {
    const memory = makeMemory();
    expect(getRecallChance(memory, memory.lastDay)).toBe(1);
    expect(getRecallChance(memory, TODAY)).toBeGreaterThan(getRecallChance(memory, TODAY + 9));
  });
});
