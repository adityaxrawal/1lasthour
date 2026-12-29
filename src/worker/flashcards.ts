import { z } from 'zod';
import type { IsolateCache } from './cache.js';
import { safeJsonParse } from './repositories.js';

/** One request can ask for several modules, so a whole study set fits inside the rate limit. */
export const MAX_FLASHCARD_MODULES = 20;

const MODULE_REF_PATTERN = /^[a-z0-9-]+\.[a-z0-9-]+$/;

export interface ModuleRef {
  topicId: string;
  moduleId: string;
}

export interface FlashcardModule extends ModuleRef {
  cards: Record<string, unknown>[];
}

/** Parses `modules=topic.module,topic.module` into unique module references. */
export const flashcardModulesSchema = z
  .string()
  .transform((value) => [...new Set(value.split(','))])
  .pipe(z.array(z.string().max(200).regex(MODULE_REF_PATTERN)).min(1).max(MAX_FLASHCARD_MODULES))
  .transform((refs) =>
    refs.map((ref): ModuleRef => {
      const [topicId = '', moduleId = ''] = ref.split('.');
      return { topicId, moduleId };
    }),
  );

const toRef = ({ topicId, moduleId }: ModuleRef): string => `${topicId}.${moduleId}`;

export const d1FlashcardsRepository = {
  /** Modules that have at least one live card, in study order. */
  async findModules(db: D1Database, level: number) {
    const { results } = await db
      .prepare(
        `SELECT
          f.topic_id AS "topicId",
          t.title AS "topicTitle",
          f.module_id AS "moduleId",
          m.title AS "moduleTitle",
          COUNT(*) AS "cardCount"
        FROM flashcards f
        INNER JOIN modules m ON m.id = f.module_id AND m.topic_id = f.topic_id
        INNER JOIN topics t ON t.id = f.topic_id
        WHERE f.status = 'live' AND t.level = ? AND t.is_published = 1 AND m.is_published = 1
        GROUP BY f.topic_id, f.module_id
        ORDER BY t.sort_order, m.number`,
      )
      .bind(level)
      .all<Record<string, unknown>>();

    return results;
  },

  /** Live cards for several modules in one query. A module without cards gets an empty list. */
  async findCards(db: D1Database, level: number, refs: ModuleRef[]): Promise<FlashcardModule[]> {
    if (refs.length === 0) return [];

    const { results } = await db
      .prepare(
        `SELECT
          f.id, f.topic_id AS "topicId", f.module_id AS "moduleId", f.los_id AS "losId",
          f.kind, f.question, f.answer, f.reason, f.hint, f.choices, f.latex, f.version,
          f.sort_order AS "sortOrder"
        FROM flashcards f
        INNER JOIN modules m ON m.id = f.module_id AND m.topic_id = f.topic_id
        INNER JOIN topics t ON t.id = f.topic_id
        WHERE f.status = 'live' AND t.level = ? AND t.is_published = 1 AND m.is_published = 1
          AND (f.topic_id, f.module_id) IN (VALUES ${refs.map(() => '(?, ?)').join(', ')})
        ORDER BY f.sort_order, f.id`,
      )
      .bind(level, ...refs.flatMap(({ topicId, moduleId }) => [topicId, moduleId]))
      .all<Record<string, unknown>>();

    const cardsByModule = new Map(refs.map((ref) => [toRef(ref), [] as Record<string, unknown>[]]));
    for (const row of results) {
      const ref = toRef({ topicId: String(row.topicId), moduleId: String(row.moduleId) });
      cardsByModule.get(ref)?.push({ ...row, choices: safeJsonParse(row.choices) });
    }

    return refs.map((ref) => ({ ...ref, cards: cardsByModule.get(toRef(ref)) ?? [] }));
  },
};

/**
 * Reads modules from the cache and fetches only the missing ones, together.
 * Caching each module on its own means that overlapping requests share the same entries.
 */
export async function getFlashcardModules(
  db: D1Database,
  cache: IsolateCache,
  level: number,
  refs: ModuleRef[],
  ttlSeconds: number,
): Promise<FlashcardModule[]> {
  const cacheKey = (ref: ModuleRef) => `flashcards:${level}:${toRef(ref)}`;
  const found = new Map<string, FlashcardModule>();

  for (const ref of refs) {
    const cached = cache.get<FlashcardModule>(cacheKey(ref));
    if (cached) found.set(toRef(ref), cached);
  }

  const missing = refs.filter((ref) => !found.has(toRef(ref)));
  for (const entry of await d1FlashcardsRepository.findCards(db, level, missing)) {
    cache.set(cacheKey(entry), entry, ttlSeconds);
    found.set(toRef(entry), entry);
  }

  return refs.map((ref) => found.get(toRef(ref)) ?? { ...ref, cards: [] });
}
