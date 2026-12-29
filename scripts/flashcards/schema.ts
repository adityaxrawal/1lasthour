import { z } from 'zod';

/** The writing rules from the content plan, checked by machine so no card can slip past them. */
const LIMITS = { question: 30, answer: 15, reason: 35, hint: 15 } as const;

/** The site marks each response with invisible characters, which would break inline LaTeX. */
const INLINE_LATEX = /\$|\\[a-z]+/i;

const countWords = (text: string): number => text.trim().split(/\s+/).length;

/** Cards use the true minus sign, which JavaScript does not read as part of a number. */
const withPlainMinus = (text: string): string => text.replaceAll('−', '-');

const readAmount = (text: string): number =>
  Number.parseFloat(withPlainMinus(text).replaceAll(',', ''));

const normalize = (text: string): string =>
  withPlainMinus(text)
    .replace(/-(?=\d)/g, 'minus ')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

const prose = (field: keyof typeof LIMITS) =>
  z
    .string()
    .trim()
    .min(1)
    .refine((text) => countWords(text) <= LIMITS[field], `${field} is over ${LIMITS[field]} words`)
    .refine((text) => !INLINE_LATEX.test(text), `${field} must not hold LaTeX; use "latex"`);

const id = z.string().regex(/^[a-z0-9-]+$/);

const choiceSchema = z.strictObject({
  text: z.string().trim().min(1),
  isCorrect: z.boolean(),
  /** For a wrong choice, the mistake that leads to it. */
  note: z.string().trim().min(1).optional(),
});

const cardSchema = z
  .strictObject({
    id: id.startsWith('fc-'),
    losId: id,
    kind: z.enum(['recall', 'trap', 'formula', 'gap']),
    question: prose('question'),
    answer: prose('answer'),
    reason: prose('reason'),
    hint: prose('hint').optional(),
    choices: z.array(choiceSchema).length(3).optional(),
    latex: z.string().trim().min(1).optional(),
    conceptId: id.optional(),
    formulaId: id.optional(),
    /** Raise this only when the meaning changes: students then see the card again. */
    version: z.number().int().min(1).default(1),
  })
  .superRefine((card, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
    const isTrap = card.kind === 'trap';

    if (isTrap !== (card.choices !== undefined)) fail('Trap cards, and only those, have choices');
    if (isTrap === (card.hint !== undefined)) fail('Every card except a trap needs a hint');
    if ((card.kind === 'formula') !== (card.latex !== undefined)) {
      fail('Formula cards, and only those, have latex');
    }
    if (card.kind === 'gap' && !card.question.includes('____')) fail('A gap card needs a ____');
    if (card.hint && ` ${normalize(card.hint)} `.includes(` ${normalize(card.answer)} `)) {
      fail('The hint gives the answer away');
    }

    if (card.choices) {
      const correct = card.choices.filter((choice) => choice.isCorrect);
      if (correct.length !== 1) fail('Exactly one choice must be correct');
      else if (correct[0]!.text !== card.answer) fail('The answer must match the correct choice');
      if (card.choices.some((choice) => !choice.isCorrect && !choice.note)) {
        fail('Every wrong choice needs a note with the mistake behind it');
      }
      if (new Set(card.choices.map((choice) => normalize(choice.text))).size !== 3) {
        fail('Choices must differ');
      }
      const amounts = card.choices.map((choice) => readAmount(choice.text));
      if (amounts.every(Number.isFinite) && amounts.some((n, i) => i > 0 && n <= amounts[i - 1]!)) {
        fail('Number choices must rise');
      }
    }
  });

export const deckSchema = z.strictObject({
  topicId: id,
  moduleId: id,
  curriculumYear: z.number().int().min(2024).max(2100),
  /** Students see a deck only once it is approved and set to live. */
  status: z.enum(['draft', 'live']),
  cards: z.array(cardSchema).min(1),
});

export type Deck = z.infer<typeof deckSchema>;

/** Checks every deck on its own, then checks across decks. Throws with every problem listed. */
export function parseDecks(files: { name: string; content: unknown }[]): Deck[] {
  const problems: string[] = [];
  const decks: Deck[] = [];
  const cardOwners = new Map<string, string>();
  const moduleOwners = new Map<string, string>();

  for (const { name, content } of files) {
    const parsed = deckSchema.safeParse(content);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        problems.push(`${name}: ${issue.path.join('.')} ${issue.message}`);
      }
      continue;
    }

    const deck = parsed.data;
    decks.push(deck);

    const moduleRef = `${deck.topicId}.${deck.moduleId}`;
    const moduleOwner = moduleOwners.get(moduleRef);
    if (moduleOwner) problems.push(`${name}: ${moduleRef} is already in ${moduleOwner}`);
    moduleOwners.set(moduleRef, name);

    for (const card of deck.cards) {
      const cardOwner = cardOwners.get(card.id);
      if (cardOwner) problems.push(`${name}: card ${card.id} is already in ${cardOwner}`);
      cardOwners.set(card.id, name);
    }
  }

  if (problems.length > 0) throw new Error(`Flashcards not loaded:\n${problems.join('\n')}`);
  return decks;
}
