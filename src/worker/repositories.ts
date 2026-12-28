export type SearchType = 'concept' | 'formula' | 'all';

export interface SearchParams {
  q: string;
  level: number;
  type: SearchType;
  limit: number;
  offset: number;
}

export interface SearchResult {
  type: 'concept' | 'formula';
  id: string;
  text?: string;
  name?: string;
  conceptType?: string;
  topicId: string;
  topicTitle: string;
  moduleId: string;
  moduleTitle: string;
  losCode: string;
}

function safeJsonParse(raw: unknown): unknown {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Sanitizes arbitrary user search input into a safe SQLite FTS5 MATCH expression.
 * Strips control chars, splits on whitespace/punctuation, double-quotes each token
 * with internal quotes escaped as `""`, and joins with spaces (implicit AND).
 * Returns null if no searchable tokens remain.
 */
function stripControlChars(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    out += code < 32 || code === 127 ? ' ' : input[i]!;
  }
  return out;
}

export function buildSafeFtsQuery(raw: string): string | null {
  const cleaned = stripControlChars(raw).trim().slice(0, 200);
  if (!cleaned) return null;

  const tokens = cleaned
    .split(/\s+/)
    .map((t) =>
      t.replace(
        /^[^a-zA-Z0-9\u00C0-\u024F\u0370-\u03FF]+|[^a-zA-Z0-9\u00C0-\u024F\u0370-\u03FF]+$/g,
        '',
      ),
    )
    .filter((t) => t.length > 0)
    .slice(0, 12);

  if (tokens.length === 0) return null;
  return tokens.map((t) => `"${t.replaceAll('"', '""')}"`).join(' ');
}

export const d1TopicsRepository = {
  async findByLevel(db: D1Database, level: number) {
    const { results } = await db
      .prepare(
        `SELECT
          t.id,
          t.level,
          t.title,
          t.description,
          t.weight,
          t.study_hours AS "studyHours",
          t.sort_order AS "sortOrder",
          t.short_title AS "shortTitle",
          t.icon_name AS "iconName",
          COUNT(m.id) AS "moduleCount"
        FROM topics t
        LEFT JOIN modules m ON m.topic_id = t.id AND m.is_published = 1
        WHERE t.level = ? AND t.is_published = 1
        GROUP BY t.id
        ORDER BY t.sort_order`,
      )
      .bind(level)
      .all<Record<string, unknown>>();

    return results;
  },

  async findByIdWithModules(db: D1Database, topicId: string, level: number) {
    const [topicBatch, modulesBatch] = await db.batch<Record<string, unknown>>([
      db
        .prepare(
          `SELECT
            id, level, title, description, weight, study_hours AS "studyHours",
            sort_order AS "sortOrder", short_title AS "shortTitle", icon_name AS "iconName",
            CASE WHEN is_published = 1 THEN 1 ELSE 0 END AS "isPublished",
            created_at AS "createdAt", updated_at AS "updatedAt"
          FROM topics
          WHERE id = ? AND level = ?
          LIMIT 1`,
        )
        .bind(topicId, level),
      db
        .prepare(
          `SELECT
            id, topic_id AS "topicId", number, title, study_time AS "studyTime",
            CASE WHEN is_published = 1 THEN 1 ELSE 0 END AS "isPublished",
            created_at AS "createdAt", updated_at AS "updatedAt"
          FROM modules
          WHERE topic_id = ? AND is_published = 1
          ORDER BY number`,
        )
        .bind(topicId),
    ]);

    const topic = topicBatch?.results[0];
    if (!topic) return null;

    return {
      ...topic,
      isPublished: Boolean(topic.isPublished),
      modules: (modulesBatch?.results ?? []).map((m) => ({
        ...m,
        isPublished: Boolean(m.isPublished),
      })),
    };
  },
};

export const d1ModulesRepository = {
  /**
   * Executes all 5 module detail queries in a SINGLE D1 batch round-trip.
   * Counts as 1 query against D1's per-invocation limit.
   */
  async findByIdWithContent(db: D1Database, topicId: string, moduleId: string) {
    const [modRes, topicRes, losRes, conceptRes, formulaRes] = await db.batch<
      Record<string, unknown>
    >([
      db
        .prepare(
          `SELECT
            id, topic_id AS "topicId", number, title, study_time AS "studyTime",
            is_published AS "isPublished", created_at AS "createdAt", updated_at AS "updatedAt"
          FROM modules
          WHERE id = ? AND topic_id = ?
          LIMIT 1`,
        )
        .bind(moduleId, topicId),
      db.prepare(`SELECT title FROM topics WHERE id = ? LIMIT 1`).bind(topicId),
      db
        .prepare(
          `SELECT
            id, module_id AS "moduleId", topic_id AS "topicId", los_code AS "losCode",
            title, description, icon, color, sort_order AS "sortOrder",
            created_at AS "createdAt", updated_at AS "updatedAt"
          FROM learning_outcomes
          WHERE module_id = ? AND topic_id = ?
          ORDER BY sort_order`,
        )
        .bind(moduleId, topicId),
      db
        .prepare(
          `SELECT
            id, los_id AS "losId", module_id AS "moduleId", topic_id AS "topicId",
            text, concept_type AS "conceptType", details, sort_order AS "sortOrder",
            created_at AS "createdAt", updated_at AS "updatedAt"
          FROM concepts
          WHERE module_id = ? AND topic_id = ?
          ORDER BY sort_order`,
        )
        .bind(moduleId, topicId),
      db
        .prepare(
          `SELECT
            id, los_id AS "losId", module_id AS "moduleId", topic_id AS "topicId",
            name, latex, formula_text AS "formulaText", variables, usage, description,
            sort_order AS "sortOrder", created_at AS "createdAt", updated_at AS "updatedAt"
          FROM formulas
          WHERE module_id = ? AND topic_id = ?
          ORDER BY sort_order`,
        )
        .bind(moduleId, topicId),
    ]);

    const moduleData = modRes?.results[0];
    if (!moduleData) return null;

    const concepts = conceptRes?.results ?? [];
    const formulas = formulaRes?.results ?? [];
    const losList = losRes?.results ?? [];

    const conceptsByLos = new Map<string, Record<string, unknown>[]>();
    for (const c of concepts) {
      const losId = String(c.losId);
      const bucket = conceptsByLos.get(losId) ?? [];
      bucket.push(c);
      conceptsByLos.set(losId, bucket);
    }

    const formulasByLos = new Map<string, Record<string, unknown>[]>();
    for (const f of formulas) {
      const losId = String(f.losId);
      const bucket = formulasByLos.get(losId) ?? [];
      // Preserve both JSON object (261 rows) and array (32 rows) shapes
      bucket.push({ ...f, variables: safeJsonParse(f.variables) });
      formulasByLos.set(losId, bucket);
    }

    const learningOutcomes = losList.map((los) => {
      const losId = String(los.id);
      return {
        ...los,
        concepts: conceptsByLos.get(losId) ?? [],
        formulas: formulasByLos.get(losId) ?? [],
      };
    });

    return {
      ...moduleData,
      isPublished: Boolean(moduleData.isPublished),
      topicId,
      topicTitle: typeof topicRes?.results[0]?.title === 'string' ? topicRes.results[0].title : '',
      losCount: losList.length,
      conceptCount: concepts.length,
      formulaCount: formulas.length,
      learningOutcomes,
    };
  },
};

export const d1SearchRepository = {
  async search(db: D1Database, params: SearchParams): Promise<SearchResult[]> {
    const ftsQuery = buildSafeFtsQuery(params.q);
    if (!ftsQuery) return [];

    const results: SearchResult[] = [];
    const wantConcepts = params.type === 'concept' || params.type === 'all';
    const wantFormulas = params.type === 'formula' || params.type === 'all';
    const conceptLimit = params.type === 'all' ? Math.ceil(params.limit / 2) : params.limit;
    const formulaLimit = params.type === 'all' ? Math.floor(params.limit / 2) : params.limit;

    const queries: D1PreparedStatement[] = [];
    if (wantConcepts && conceptLimit > 0) {
      queries.push(
        db
          .prepare(
            `SELECT
              c.id, c.text, c.concept_type AS "conceptType", c.topic_id AS "topicId",
              t.title AS "topicTitle", c.module_id AS "moduleId", m.title AS "moduleTitle",
              (
                SELECT lo.los_code
                FROM learning_outcomes lo
                WHERE lo.id = c.los_id AND lo.module_id = c.module_id AND lo.topic_id = c.topic_id
                LIMIT 1
              ) AS "losCode"
            FROM concepts_fts fts
            INNER JOIN concepts c ON c.rowid = fts.rowid
            INNER JOIN modules m ON m.id = c.module_id AND m.topic_id = c.topic_id
            INNER JOIN topics t ON t.id = c.topic_id AND t.level = ?
            WHERE concepts_fts MATCH ?
            ORDER BY bm25(concepts_fts)
            LIMIT ? OFFSET ?`,
          )
          .bind(params.level, ftsQuery, conceptLimit, params.offset),
      );
    }

    if (wantFormulas && formulaLimit > 0) {
      queries.push(
        db
          .prepare(
            `SELECT
              f.id, f.name, f.topic_id AS "topicId",
              t.title AS "topicTitle", f.module_id AS "moduleId", m.title AS "moduleTitle",
              (
                SELECT lo.los_code
                FROM learning_outcomes lo
                WHERE lo.id = f.los_id AND lo.module_id = f.module_id AND lo.topic_id = f.topic_id
                LIMIT 1
              ) AS "losCode"
            FROM formulas_fts fts
            INNER JOIN formulas f ON f.rowid = fts.rowid
            INNER JOIN modules m ON m.id = f.module_id AND m.topic_id = f.topic_id
            INNER JOIN topics t ON t.id = f.topic_id AND t.level = ?
            WHERE formulas_fts MATCH ?
            ORDER BY bm25(formulas_fts)
            LIMIT ? OFFSET ?`,
          )
          .bind(params.level, ftsQuery, formulaLimit, params.offset),
      );
    }

    if (queries.length === 0) return [];
    const batch = await db.batch<Record<string, unknown>>(queries);

    let idx = 0;
    if (wantConcepts && conceptLimit > 0) {
      for (const r of batch[idx++]?.results ?? []) {
        results.push({
          type: 'concept',
          id: String(r.id),
          text: String(r.text ?? ''),
          conceptType: String(r.conceptType ?? ''),
          topicId: String(r.topicId),
          topicTitle: String(r.topicTitle ?? ''),
          moduleId: String(r.moduleId),
          moduleTitle: String(r.moduleTitle ?? ''),
          losCode: String(r.losCode ?? ''),
        });
      }
    }

    if (wantFormulas && formulaLimit > 0) {
      for (const r of batch[idx]?.results ?? []) {
        results.push({
          type: 'formula',
          id: String(r.id),
          name: String(r.name ?? ''),
          topicId: String(r.topicId),
          topicTitle: String(r.topicTitle ?? ''),
          moduleId: String(r.moduleId),
          moduleTitle: String(r.moduleTitle ?? ''),
          losCode: String(r.losCode ?? ''),
        });
      }
    }

    return results;
  },
};

// ─── Honeypot blocklist (D1 + short per-isolate cache; hashed IPs only) ───────
const BLOCK_CACHE_MAX = 2000;
const BLOCK_CACHE_TTL_MS = 60_000;
const blockedCache = new Map<string, { blocked: boolean; expiresAt: number }>();

export const blockedIpsRepository = {
  async isBlocked(db: D1Database, ipHash: string): Promise<boolean> {
    const cached = blockedCache.get(ipHash);
    const now = Date.now();
    if (cached && now < cached.expiresAt) return cached.blocked;

    const row = await db
      .prepare('SELECT 1 AS hit FROM blocked_ips WHERE ip_hash = ? LIMIT 1')
      .bind(ipHash)
      .first<{ hit: number }>();

    const blocked = row !== null;
    if (blockedCache.size >= BLOCK_CACHE_MAX) blockedCache.clear();
    blockedCache.set(ipHash, { blocked, expiresAt: now + BLOCK_CACHE_TTL_MS });
    return blocked;
  },

  async block(db: D1Database, ipHash: string): Promise<void> {
    if (blockedCache.size >= BLOCK_CACHE_MAX) blockedCache.clear();
    blockedCache.set(ipHash, { blocked: true, expiresAt: Date.now() + BLOCK_CACHE_TTL_MS });
    await db
      .prepare(
        "INSERT OR IGNORE INTO blocked_ips (ip_hash, blocked_at) VALUES (?, datetime('now'))",
      )
      .bind(ipHash)
      .run();
  },

  clearCache(): void {
    blockedCache.clear();
  },
};
