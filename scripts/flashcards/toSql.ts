import type { Deck } from './schema.js';

type SqlValue = string | number | null | undefined;

const COLUMNS = [
  'id',
  'topic_id',
  'module_id',
  'los_id',
  'kind',
  'question',
  'answer',
  'reason',
  'hint',
  'choices',
  'latex',
  'concept_id',
  'formula_id',
  'curriculum_year',
  'version',
  'status',
  'sort_order',
] as const;

function sqlVal(value: SqlValue): string {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') return String(value);
  return `'${value.replaceAll("'", "''")}'`;
}

/**
 * Builds SQL that can be run any number of times.
 *
 * - A card is inserted or updated in place, so the table is never empty while it runs.
 * - An older file can never overwrite a newer version of a card.
 * - A card that is no longer in its deck is retired, not deleted. Decks that are not in `decks`
 *   are left alone.
 *
 * @param options.preview - Marks drafts as live. For staging only, so they can be reviewed there.
 */
export function decksToSql(decks: Deck[], { preview = false } = {}): string {
  const updates = COLUMNS.filter((column) => column !== 'id')
    .map((column) => `${column}=excluded.${column}`)
    .join(', ');

  const statements = decks.flatMap((deck) => {
    const status = preview ? 'live' : deck.status;

    const upserts = deck.cards.map((card, index) => {
      const values: Record<(typeof COLUMNS)[number], SqlValue> = {
        id: card.id,
        topic_id: deck.topicId,
        module_id: deck.moduleId,
        los_id: card.losId,
        kind: card.kind,
        question: card.question,
        answer: card.answer,
        reason: card.reason,
        hint: card.hint,
        choices: card.choices && JSON.stringify(card.choices),
        latex: card.latex,
        concept_id: card.conceptId,
        formula_id: card.formulaId,
        curriculum_year: deck.curriculumYear,
        version: card.version,
        status,
        sort_order: index,
      };
      return (
        `INSERT INTO flashcards (${COLUMNS.join(', ')}) ` +
        `VALUES (${COLUMNS.map((column) => sqlVal(values[column])).join(', ')}) ` +
        `ON CONFLICT(id) DO UPDATE SET ${updates}, updated_at=datetime('now') ` +
        `WHERE excluded.version >= flashcards.version;`
      );
    });

    const keptIds = deck.cards.map((card) => sqlVal(card.id)).join(', ');
    return [
      ...upserts,
      `UPDATE flashcards SET status='retired', updated_at=datetime('now') ` +
        `WHERE topic_id=${sqlVal(deck.topicId)} AND module_id=${sqlVal(deck.moduleId)} ` +
        `AND status<>'retired' AND id NOT IN (${keptIds});`,
    ];
  });

  return `${statements.join('\n')}\n`;
}
