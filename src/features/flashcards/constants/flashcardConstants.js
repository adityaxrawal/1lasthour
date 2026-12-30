export const CARD_KIND = {
  RECALL: 'recall',
  TRAP: 'trap',
  FORMULA: 'formula',
  GAP: 'gap',
};

export const KIND_LABELS = {
  [CARD_KIND.RECALL]: 'Recall',
  [CARD_KIND.TRAP]: 'Exam trap',
  [CARD_KIND.FORMULA]: 'Formula',
  [CARD_KIND.GAP]: 'Fill the gap',
};

/** How well the student recalled a card. */
export const GRADE = {
  AGAIN: 'again',
  HARD: 'hard',
  GOOD: 'good',
};

/** Cards exist for Level I only. */
export const FLASHCARD_LEVEL = 1;

/** The API accepts this many modules in one request. */
export const MAX_MODULES_PER_REQUEST = 20;

export const NEW_CARDS_PER_DAY = 10;
export const MAX_SET_SIZE = 100;
export const LAST_HOUR_SET_SIZE = 20;
export const SECONDS_PER_CARD = 27;

/** A missed card comes back after this many others. */
export const MISSED_CARD_GAP = 3;

/** After this many misses in one set, a card rests until tomorrow. */
export const MISSES_BEFORE_REST = 3;

/** Every studied card is seen once more in this many days before the exam. */
export const FINAL_REVIEW_DAYS = 7;
