import { CARD_KIND } from '../constants/flashcardConstants';
import { toModuleRef } from '../utils/moduleRef';

const KINDS = new Set(Object.values(CARD_KIND));

const isText = (value) => typeof value === 'string' && value.trim() !== '';

const hasValidChoices = (choices) =>
  Array.isArray(choices) &&
  choices.length > 1 &&
  choices.every((choice) => isText(choice?.text)) &&
  choices.filter((choice) => choice.isCorrect === true).length === 1;

/**
 * Turns a card from the API into the shape the site uses. Returns null for a card that could
 * not be shown properly, so one bad card never breaks a set.
 *
 * @typedef {Object} Flashcard
 * @property {string} id
 * @property {string} topicId
 * @property {string} moduleId
 * @property {string} moduleRef
 * @property {string} losId
 * @property {string} kind
 * @property {number} version
 * @property {string} question
 * @property {string} answer
 * @property {string} reason
 * @property {string | null} hint
 * @property {string | null} latex
 * @property {{ text: string, isCorrect: boolean, note: string | null }[] | null} choices
 */
export function parseCard(raw) {
  const texts = [raw?.id, raw?.topicId, raw?.moduleId, raw?.question, raw?.answer, raw?.reason];
  if (!texts.every(isText) || !KINDS.has(raw.kind)) return null;
  const isTrap = raw.kind === CARD_KIND.TRAP;
  if (isTrap && !hasValidChoices(raw.choices)) return null;

  return {
    id: raw.id,
    topicId: raw.topicId,
    moduleId: raw.moduleId,
    moduleRef: toModuleRef(raw.topicId, raw.moduleId),
    losId: raw.losId ?? '',
    kind: raw.kind,
    version: Number.isInteger(raw.version) ? raw.version : 1,
    question: raw.question,
    answer: raw.answer,
    reason: raw.reason,
    hint: isText(raw.hint) ? raw.hint : null,
    latex: isText(raw.latex) ? raw.latex : null,
    choices: isTrap
      ? raw.choices.map(({ text, isCorrect, note }) => ({
          text,
          isCorrect: isCorrect === true,
          note: isText(note) ? note : null,
        }))
      : null,
  };
}
