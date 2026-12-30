import { CARD_KIND } from '../constants/flashcardConstants';

export const TODAY = 20_000;
export const DAY = { today: TODAY, examDay: null };

export const makeCard = (id, overrides = {}) => ({
  id,
  topicId: 'quant',
  moduleId: 'tvm',
  moduleRef: 'quant.tvm',
  losId: 'tvm-a',
  kind: CARD_KIND.RECALL,
  version: 1,
  question: `Question ${id}`,
  answer: `Answer ${id}`,
  reason: `Reason ${id}`,
  hint: `Hint ${id}`,
  latex: null,
  choices: null,
  ...overrides,
});

export const makeTrap = (id, overrides = {}) =>
  makeCard(id, {
    kind: CARD_KIND.TRAP,
    hint: null,
    choices: [
      { text: 'Wrong one', isCorrect: false, note: 'A common slip' },
      { text: 'Right one', isCorrect: true, note: null },
      { text: 'Other wrong', isCorrect: false, note: null },
    ],
    ...overrides,
  });

export const makeMemory = (overrides = {}) => ({
  version: 1,
  stability: 10,
  difficulty: 5,
  firstDay: TODAY - 20,
  lastDay: TODAY - 5,
  dueDay: TODAY + 5,
  reps: 2,
  lapses: 0,
  ...overrides,
});
