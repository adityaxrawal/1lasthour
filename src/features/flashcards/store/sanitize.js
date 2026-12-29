import { GRADE } from '../constants/flashcardConstants';

const GRADES = new Set(Object.values(GRADE));

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isCount = (value) => Number.isInteger(value) && value >= 0;
const isPositive = (value) => Number.isFinite(value) && value > 0;
const isText = (value) => typeof value === 'string' && value !== '';

/** Saved memory of one card, or null when any part of it is damaged. */
export function sanitizeMemory(value) {
  if (!isObject(value)) return null;
  const { version, stability, difficulty, firstDay, lastDay, dueDay, reps, lapses } = value;
  const isValid =
    [version, firstDay, lastDay, dueDay, reps, lapses].every(isCount) &&
    isPositive(stability) &&
    isPositive(difficulty) &&
    dueDay > lastDay;
  return isValid
    ? { version, stability, difficulty, firstDay, lastDay, dueDay, reps, lapses }
    : null;
}

/** Saved memories of one module. A damaged card is dropped on its own; the rest are kept. */
export function sanitizeMemories(value) {
  if (!isObject(value)) return {};
  return Object.fromEntries(
    Object.entries(value).flatMap(([cardId, saved]) => {
      const memory = sanitizeMemory(saved);
      return memory ? [[cardId, memory]] : [];
    })
  );
}

const isCardRef = (value) => isText(value?.id) && isText(value?.moduleRef);

const isAnswer = (value) =>
  isText(value?.cardId) &&
  isText(value?.moduleRef) &&
  GRADES.has(value?.grade) &&
  typeof value?.isScheduled === 'boolean';

/** A saved study set, or null when it cannot be trusted. Card memories are saved elsewhere. */
export function sanitizeStudySet(value) {
  const isValid =
    isObject(value) &&
    isText(value.id) &&
    isCount(value.turn) &&
    Array.isArray(value.cards) &&
    value.cards.length > 0 &&
    value.cards.every(isCardRef) &&
    Array.isArray(value.answers) &&
    value.answers.every(isAnswer);
  if (!isValid) return null;

  return {
    id: value.id,
    turn: value.turn,
    cards: value.cards.map(({ id, moduleRef }) => ({ id, moduleRef })),
    answers: value.answers.map(({ cardId, moduleRef, grade, isScheduled, previous }) => ({
      cardId,
      moduleRef,
      grade,
      isScheduled,
      previous: sanitizeMemory(previous),
    })),
  };
}
