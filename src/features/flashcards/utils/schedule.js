import { forgetting_curve, fsrs, generatorParameters, Rating, State } from 'ts-fsrs';

import { FINAL_REVIEW_DAYS, GRADE } from '../constants/flashcardConstants';

const MS_PER_DAY = 86_400_000;

/**
 * What a student remembers about one card.
 *
 * @typedef {Object} CardMemory
 * @property {number} version - Version of the card that was studied
 * @property {number} stability - Days until the chance of recall falls to 90%
 * @property {number} difficulty - 1 (easy) to 10 (hard)
 * @property {number} firstDay - Calendar day it was first studied
 * @property {number} lastDay - Calendar day it was last studied
 * @property {number} dueDay - Calendar day it should be seen again
 * @property {number} reps
 * @property {number} lapses - Times it was forgotten
 */

const parameters = generatorParameters({
  request_retention: 0.9,
  maximum_interval: 365,
  // Whole days only. Repeats inside one set are handled by the set itself.
  enable_short_term: false,
});
const scheduler = fsrs(parameters);

const RATINGS = {
  [GRADE.AGAIN]: Rating.Again,
  [GRADE.HARD]: Rating.Hard,
  [GRADE.GOOD]: Rating.Good,
};

// The scheduler works with dates. Midnight UTC on both sides keeps every gap a whole day,
// whatever the student's time zone or daylight-saving changes.
const toDate = (day) => new Date(day * MS_PER_DAY);

/** A device clock can be moved back, but a card cannot have been studied in the future. */
const getElapsedDays = (memory, today) => Math.max(0, today - memory.lastDay);

/** Works out the student's memory of a card after an answer. */
export function scheduleCard({ memory, version, grade, today, examDay = null }) {
  const elapsedDays = memory ? getElapsedDays(memory, today) : 0;
  const { card } = scheduler.next(
    {
      due: toDate(memory ? Math.min(memory.dueDay, today) : today),
      stability: memory?.stability ?? 0,
      difficulty: memory?.difficulty ?? 0,
      elapsed_days: 0,
      scheduled_days: 0,
      learning_steps: 0,
      reps: memory?.reps ?? 0,
      lapses: memory?.lapses ?? 0,
      state: memory ? State.Review : State.New,
      last_review: memory ? toDate(today - elapsedDays) : undefined,
    },
    toDate(today),
    RATINGS[grade]
  );

  const tomorrow = today + 1;
  const nextDay = today + Math.max(1, card.scheduled_days);
  const isExamAhead = examDay !== null && examDay > today;

  return {
    version,
    stability: card.stability,
    difficulty: card.difficulty,
    firstDay: memory?.firstDay ?? today,
    lastDay: today,
    dueDay: isExamAhead ? Math.max(tomorrow, Math.min(nextDay, examDay - 1)) : nextDay,
    reps: card.reps,
    lapses: (memory?.lapses ?? 0) + (grade === GRADE.AGAIN ? 1 : 0),
  };
}

/**
 * True when a studied card should be seen again.
 * A card whose content changed, or that was saved under a wrong clock, is always due.
 */
export function isCardDue(memory, { version, today, examDay = null }) {
  if (memory.version !== version) return true;
  // One day of slack covers a student who has flown west.
  if (memory.lastDay > today + 1) return true;
  if (memory.dueDay <= today) return true;

  const finalReviewDay = examDay === null ? null : examDay - FINAL_REVIEW_DAYS;
  return (
    finalReviewDay !== null &&
    today >= finalReviewDay &&
    today < examDay &&
    memory.lastDay < finalReviewDay
  );
}

/** Chance, from 0 to 1, that the student can recall the card today. */
export function getRecallChance(memory, today) {
  return forgetting_curve(parameters.w, getElapsedDays(memory, today), memory.stability);
}

/** How much of a card is left before it is due again, from 1 (just studied) to 0 (due). */
export function getFreshness(memory, context) {
  if (isCardDue(memory, context)) return 0;
  const interval = memory.dueDay - memory.lastDay;
  return Math.min(1, (memory.dueDay - context.today) / Math.max(1, interval));
}
