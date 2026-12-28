/**
 * Generates an idempotent, zero-downtime SQLite/D1 seed script from data/level1-v2.
 *
 * Uses INSERT ... ON CONFLICT DO UPDATE (never wipes tables before inserting),
 * so running against a live D1 database never causes empty/404 reads mid-seed.
 * External-content FTS5 tables are synced automatically by triggers on write.
 *
 * Usage (MUST use tsx because data/level1-v2 uses extensionless imports):
 *   pnpm exec tsx scripts/generate-d1-seed.ts > migrations/seed-level1.sql
 */
import { createHash } from 'node:crypto';
import { CFA_LEVEL_1_DATA } from '../data/level1-v2/index.js';

const ICON_MAP: Record<string, string> = {
  'quantitative-methods': 'Calculator',
  economics: 'Globe',
  'financial-statement-analysis': 'BookOpen',
  'corporate-issuers': 'Briefcase',
  'equity-investments': 'TrendingUp',
  'fixed-income': 'Activity',
  derivatives: 'Target',
  'alternative-investments': 'Users',
  'portfolio-management': 'BarChart',
  'ethical-and-professional-standards': 'Scale',
};

function sqlVal(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : 'NULL';
  return `'${value.replaceAll("'", "''")}'`;
}

function appendChunkedCleanup(
  out: string[],
  label: string,
  keys: string[],
  deleteSql: (kind: string) => string,
  chunkSize = 100,
): void {
  for (let i = 0; i < keys.length; i += chunkSize) {
    const values = keys
      .slice(i, i + chunkSize)
      .map((k) => `(${sqlVal(label)}, ${sqlVal(k)})`)
      .join(', ');
    out.push(`INSERT INTO _seed_keep (kind, k) VALUES ${values};`);
  }
  out.push(deleteSql(label));
}

const lines: string[] = [];
const versionHash = createHash('sha256')
  .update(JSON.stringify(CFA_LEVEL_1_DATA))
  .digest('hex')
  .slice(0, 16);

lines.push('-- Auto-generated D1 seed for CFA Level 1 (idempotent upserts)');
lines.push(`-- Seed version: ${versionHash}`);
lines.push('');

const topicIds: string[] = [];
const moduleKeys: string[] = [];
const losKeys: string[] = [];
const conceptKeys: string[] = [];
const formulaKeys: string[] = [];

for (let i = 0; i < CFA_LEVEL_1_DATA.length; i++) {
  const topic = CFA_LEVEL_1_DATA[i];
  topicIds.push(topic.id);

  lines.push(
    `INSERT INTO topics (id, level, title, description, weight, study_hours, sort_order, icon_name, is_published, updated_at) ` +
      `VALUES (${sqlVal(topic.id)}, 1, ${sqlVal(topic.title)}, ${sqlVal(topic.description ?? null)}, ` +
      `${sqlVal(topic.weight)}, ${sqlVal(topic.studyHours ?? null)}, ${sqlVal(i)}, ` +
      `${sqlVal(ICON_MAP[topic.id] ?? null)}, 1, datetime('now')) ` +
      `ON CONFLICT(id) DO UPDATE SET ` +
      `level=excluded.level, title=excluded.title, description=excluded.description, ` +
      `weight=excluded.weight, study_hours=excluded.study_hours, sort_order=excluded.sort_order, ` +
      `icon_name=excluded.icon_name, is_published=excluded.is_published, updated_at=datetime('now');`,
  );

  for (let mi = 0; mi < (topic.modules?.length ?? 0); mi++) {
    const mod = topic.modules[mi];
    moduleKeys.push(`${topic.id}::${mod.id}`);

    lines.push(
      `INSERT INTO modules (id, topic_id, number, title, study_time, is_published, updated_at) ` +
        `VALUES (${sqlVal(mod.id)}, ${sqlVal(topic.id)}, ${sqlVal(mod.number ?? mi + 1)}, ` +
        `${sqlVal(mod.title)}, ${sqlVal(mod.studyTime ?? null)}, 1, datetime('now')) ` +
        `ON CONFLICT(id, topic_id) DO UPDATE SET ` +
        `number=excluded.number, title=excluded.title, study_time=excluded.study_time, ` +
        `is_published=excluded.is_published, updated_at=datetime('now');`,
    );

    for (let li = 0; li < (mod.learningOutcomes?.length ?? 0); li++) {
      const los = mod.learningOutcomes[li];
      losKeys.push(`${topic.id}::${mod.id}::${los.losId}`);

      lines.push(
        `INSERT INTO learning_outcomes (id, module_id, topic_id, los_code, title, description, icon, color, sort_order, updated_at) ` +
          `VALUES (${sqlVal(los.losId)}, ${sqlVal(mod.id)}, ${sqlVal(topic.id)}, ${sqlVal(los.losCode)}, ` +
          `${sqlVal(los.title)}, ${sqlVal(los.description ?? null)}, ${sqlVal(los.icon ?? null)}, ` +
          `${sqlVal(los.color ?? null)}, ${sqlVal(li)}, datetime('now')) ` +
          `ON CONFLICT(id, module_id, topic_id) DO UPDATE SET ` +
          `los_code=excluded.los_code, title=excluded.title, description=excluded.description, ` +
          `icon=excluded.icon, color=excluded.color, sort_order=excluded.sort_order, updated_at=datetime('now');`,
      );

      for (let ci = 0; ci < (los.concepts?.length ?? 0); ci++) {
        const c = los.concepts[ci];
        conceptKeys.push(`${topic.id}::${mod.id}::${los.losId}::${c.id}`);

        lines.push(
          `INSERT INTO concepts (id, los_id, module_id, topic_id, text, concept_type, details, sort_order, updated_at) ` +
            `VALUES (${sqlVal(c.id)}, ${sqlVal(los.losId)}, ${sqlVal(mod.id)}, ${sqlVal(topic.id)}, ` +
            `${sqlVal(c.text)}, ${sqlVal(c.type)}, ${sqlVal(c.details ?? null)}, ${sqlVal(ci)}, datetime('now')) ` +
            `ON CONFLICT(id, los_id, module_id, topic_id) DO UPDATE SET ` +
            `text=excluded.text, concept_type=excluded.concept_type, details=excluded.details, ` +
            `sort_order=excluded.sort_order, updated_at=datetime('now');`,
        );
      }

      for (let fi = 0; fi < (los.formulas?.length ?? 0); fi++) {
        const f = los.formulas[fi];
        formulaKeys.push(`${topic.id}::${mod.id}::${los.losId}::${f.id}`);
        const varsJson = f.variables !== undefined && f.variables !== null ? JSON.stringify(f.variables) : null;

        lines.push(
          `INSERT INTO formulas (id, los_id, module_id, topic_id, name, latex, variables, usage, sort_order, updated_at) ` +
            `VALUES (${sqlVal(f.id)}, ${sqlVal(los.losId)}, ${sqlVal(mod.id)}, ${sqlVal(topic.id)}, ` +
            `${sqlVal(f.name)}, ${sqlVal(f.latex ?? null)}, ${sqlVal(varsJson)}, ${sqlVal(f.usage ?? null)}, ` +
            `${sqlVal(fi)}, datetime('now')) ` +
            `ON CONFLICT(id, los_id, module_id, topic_id) DO UPDATE SET ` +
            `name=excluded.name, latex=excluded.latex, variables=excluded.variables, ` +
            `usage=excluded.usage, sort_order=excluded.sort_order, updated_at=datetime('now');`,
        );
      }
    }
  }
}

lines.push('');
lines.push(
  '-- Clean up any stale Level 1 rows removed from source data (chunked to stay well under D1 100KB statement cap; FTS5 delete triggers keep indexes synced)',
);
lines.push('CREATE TABLE IF NOT EXISTS _seed_keep (kind TEXT NOT NULL, k TEXT NOT NULL, PRIMARY KEY (kind, k));');
lines.push('DELETE FROM _seed_keep;');
appendChunkedCleanup(
  lines,
  'formula',
  formulaKeys,
  () =>
    `DELETE FROM formulas WHERE topic_id IN (SELECT id FROM topics WHERE level = 1) AND NOT EXISTS (SELECT 1 FROM _seed_keep WHERE kind = 'formula' AND k = (formulas.topic_id || '::' || formulas.module_id || '::' || formulas.los_id || '::' || formulas.id));`,
);
appendChunkedCleanup(
  lines,
  'concept',
  conceptKeys,
  () =>
    `DELETE FROM concepts WHERE topic_id IN (SELECT id FROM topics WHERE level = 1) AND NOT EXISTS (SELECT 1 FROM _seed_keep WHERE kind = 'concept' AND k = (concepts.topic_id || '::' || concepts.module_id || '::' || concepts.los_id || '::' || concepts.id));`,
);
appendChunkedCleanup(
  lines,
  'los',
  losKeys,
  () =>
    `DELETE FROM learning_outcomes WHERE topic_id IN (SELECT id FROM topics WHERE level = 1) AND NOT EXISTS (SELECT 1 FROM _seed_keep WHERE kind = 'los' AND k = (learning_outcomes.topic_id || '::' || learning_outcomes.module_id || '::' || learning_outcomes.id));`,
);
appendChunkedCleanup(
  lines,
  'module',
  moduleKeys,
  () =>
    `DELETE FROM modules WHERE topic_id IN (SELECT id FROM topics WHERE level = 1) AND NOT EXISTS (SELECT 1 FROM _seed_keep WHERE kind = 'module' AND k = (modules.topic_id || '::' || modules.id));`,
);
appendChunkedCleanup(
  lines,
  'topic',
  topicIds,
  () =>
    `DELETE FROM topics WHERE level = 1 AND NOT EXISTS (SELECT 1 FROM _seed_keep WHERE kind = 'topic' AND k = topics.id);`,
);
lines.push('DROP TABLE _seed_keep;');

lines.push('');
lines.push('-- Record seed metadata');
lines.push(
  `INSERT INTO schema_meta (key, value) VALUES ('seed_version_l1', ${sqlVal(versionHash)}) ` +
    `ON CONFLICT(key) DO UPDATE SET value=excluded.value;`,
);
lines.push(
  `INSERT INTO schema_meta (key, value) VALUES ('seeded_at_l1', datetime('now')) ` +
    `ON CONFLICT(key) DO UPDATE SET value=excluded.value;`,
);

lines.push('');
process.stdout.write(lines.join('\n'));
