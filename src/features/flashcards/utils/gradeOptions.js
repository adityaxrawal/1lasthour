import { CARD_KIND, GRADE, MISSES_BEFORE_REST } from '../constants/flashcardConstants';

import { formatGap } from './dayText';
import { isCardDue, scheduleCard } from './schedule';

const LABELS = {
  [GRADE.AGAIN]: 'Forgot it',
  [GRADE.HARD]: 'Took effort',
  [GRADE.GOOD]: 'Knew it',
};

/**
 * A wrong choice is a miss, and a right one cannot be. A hint rules out "Knew it", because the
 * student did not recall the card unaided.
 */
function getAllowedGrades({ kind, isCorrect, isHintUsed }) {
  if (kind === CARD_KIND.TRAP) return isCorrect ? [GRADE.HARD, GRADE.GOOD] : [GRADE.AGAIN];
  return isHintUsed ? [GRADE.AGAIN, GRADE.HARD] : [GRADE.AGAIN, GRADE.HARD, GRADE.GOOD];
}

function getNextDay({ card, memory, grade, today, examDay }) {
  const { version } = card;
  const isScheduled = !memory || isCardDue(memory, { version, today, examDay });
  return isScheduled
    ? scheduleCard({ memory, version, grade, today, examDay }).dueDay
    : memory.dueDay;
}

/**
 * The answers a student can give, each with when the card would come back.
 *
 * @param {Object} input
 * @param {number} input.misses - Times this card was missed in this set
 * @param {boolean} [input.isCorrect] - Trap cards only
 */
export function getGradeOptions({ card, memory, misses, isCorrect, isHintUsed, today, examDay }) {
  return getAllowedGrades({ kind: card.kind, isCorrect, isHintUsed }).map((grade) => {
    const isBackInSet = grade === GRADE.AGAIN && misses + 1 < MISSES_BEFORE_REST;
    const nextDay = getNextDay({ card, memory, grade, today, examDay });
    return {
      grade,
      label:
        card.kind === CARD_KIND.TRAP && grade === GRADE.AGAIN ? 'Show me again' : LABELS[grade],
      when: isBackInSet ? 'in this set' : formatGap(nextDay - today),
    };
  });
}
