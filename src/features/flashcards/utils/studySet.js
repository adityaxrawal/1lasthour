import { GRADE, MISSED_CARD_GAP, MISSES_BEFORE_REST } from '../constants/flashcardConstants';

/**
 * A study set is saved as the cards it started with plus the list of answers given.
 * Everything else, such as what comes next, is worked out from those, so the saved set can
 * never disagree with itself and undoing is only a matter of dropping the last answer.
 *
 * @typedef {Object} StudySet
 * @property {string} id
 * @property {{ id: string, moduleRef: string }[]} cards
 * @property {{ cardId: string, grade: string, previous: Object | null }[]} answers
 *   `previous` is the card's memory before the answer, so that undo can restore it
 * @property {number} turn - Goes up on every answer and every undo, and never comes back down
 */

export function createStudySet(id, cards) {
  const seen = new Set();
  const uniqueCards = cards.filter((card) => !seen.has(card.id) && seen.add(card.id));
  return {
    id,
    cards: uniqueCards.map((card) => ({ id: card.id, moduleRef: card.moduleRef })),
    answers: [],
    turn: 0,
  };
}

export const addAnswer = (set, answer) => ({
  ...set,
  answers: [...set.answers, answer],
  turn: set.turn + 1,
});

export const removeLastAnswer = (set) => ({
  ...set,
  answers: set.answers.slice(0, -1),
  turn: set.turn + 1,
});

/**
 * Replays the answers to find where the set stands.
 *
 * @param {StudySet} set
 * @param {(cardId: string) => boolean} [isAvailable] - Cards that were removed from the site, or
 *   that could not be loaded, are passed over
 */
export function getSetProgress(set, isAvailable = () => true) {
  const cardIds = set.cards.map((card) => card.id).filter(isAvailable);
  const missesById = {};
  const doneIds = new Set();
  let queue = cardIds;

  for (const { cardId, grade } of set.answers) {
    if (!queue.includes(cardId)) continue;
    queue = queue.filter((id) => id !== cardId);

    if (grade === GRADE.AGAIN) {
      missesById[cardId] = (missesById[cardId] ?? 0) + 1;
      if (missesById[cardId] < MISSES_BEFORE_REST) {
        queue.splice(MISSED_CARD_GAP, 0, cardId);
        continue;
      }
    }
    doneIds.add(cardId);
  }

  return {
    cardIds,
    currentId: queue[0] ?? null,
    remainingCount: queue.length,
    doneCount: doneIds.size,
    total: cardIds.length,
    missesById,
    isComplete: queue.length === 0,
  };
}
