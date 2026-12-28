-- ═════════════════════════════════════════════════════════════════════════════
-- 1LastHour Cloudflare D1 Schema (SQLite + External-Content FTS5)
-- Converted from PostgreSQL scripts/schema.sql
-- ═════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS schema_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- ─── topics ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS topics (
  id TEXT PRIMARY KEY,
  level INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  weight TEXT NOT NULL,
  study_hours TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  short_title TEXT,
  icon_name TEXT,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_topics_level_pub_sort
  ON topics(level, is_published, sort_order);

-- ─── modules ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS modules (
  id TEXT NOT NULL,
  topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  number INTEGER NOT NULL,
  title TEXT NOT NULL,
  study_time TEXT,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (id, topic_id)
);

CREATE INDEX IF NOT EXISTS idx_modules_topic_pub_num
  ON modules(topic_id, is_published, number);

-- ─── learning_outcomes ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS learning_outcomes (
  id TEXT NOT NULL,
  module_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  los_code TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  color TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (id, module_id, topic_id)
);

CREATE INDEX IF NOT EXISTS idx_los_module
  ON learning_outcomes(module_id, topic_id, sort_order);

-- ─── concepts ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS concepts (
  id TEXT NOT NULL,
  los_id TEXT NOT NULL,
  module_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  text TEXT NOT NULL,
  concept_type TEXT NOT NULL,
  details TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (id, los_id, module_id, topic_id)
);

CREATE INDEX IF NOT EXISTS idx_concepts_mod
  ON concepts(module_id, topic_id, sort_order);

-- ─── formulas ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS formulas (
  id TEXT NOT NULL,
  los_id TEXT NOT NULL,
  module_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  name TEXT NOT NULL,
  latex TEXT,
  formula_text TEXT,
  variables TEXT, -- JSON string (mixed object or array preserved)
  usage TEXT,
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (id, los_id, module_id, topic_id)
);

CREATE INDEX IF NOT EXISTS idx_formulas_mod
  ON formulas(module_id, topic_id, sort_order);

-- ─── blocked_ips (honeypot persistence; hashed IPs only) ─────────────────────
CREATE TABLE IF NOT EXISTS blocked_ips (
  ip_hash TEXT PRIMARY KEY,
  blocked_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ─── External-content FTS5 search indexes ────────────────────────────────────
-- Avoids full table scans (protects D1 5M rows_read/day) and bypasses D1's
-- 50-byte LIKE pattern limit. Kept atomically in sync by triggers below.
CREATE VIRTUAL TABLE IF NOT EXISTS concepts_fts USING fts5(
  text,
  details,
  content='concepts',
  content_rowid='rowid'
);

CREATE TRIGGER IF NOT EXISTS concepts_fts_ai AFTER INSERT ON concepts BEGIN
  INSERT INTO concepts_fts(rowid, text, details)
  VALUES (new.rowid, new.text, COALESCE(new.details, ''));
END;

CREATE TRIGGER IF NOT EXISTS concepts_fts_ad AFTER DELETE ON concepts BEGIN
  INSERT INTO concepts_fts(concepts_fts, rowid, text, details)
  VALUES ('delete', old.rowid, old.text, COALESCE(old.details, ''));
END;

CREATE TRIGGER IF NOT EXISTS concepts_fts_au AFTER UPDATE ON concepts BEGIN
  INSERT INTO concepts_fts(concepts_fts, rowid, text, details)
  VALUES ('delete', old.rowid, old.text, COALESCE(old.details, ''));
  INSERT INTO concepts_fts(rowid, text, details)
  VALUES (new.rowid, new.text, COALESCE(new.details, ''));
END;

CREATE VIRTUAL TABLE IF NOT EXISTS formulas_fts USING fts5(
  name,
  usage,
  content='formulas',
  content_rowid='rowid'
);

CREATE TRIGGER IF NOT EXISTS formulas_fts_ai AFTER INSERT ON formulas BEGIN
  INSERT INTO formulas_fts(rowid, name, usage)
  VALUES (new.rowid, new.name, COALESCE(new.usage, ''));
END;

CREATE TRIGGER IF NOT EXISTS formulas_fts_ad AFTER DELETE ON formulas BEGIN
  INSERT INTO formulas_fts(formulas_fts, rowid, name, usage)
  VALUES ('delete', old.rowid, old.name, COALESCE(old.usage, ''));
END;

CREATE TRIGGER IF NOT EXISTS formulas_fts_au AFTER UPDATE ON formulas BEGIN
  INSERT INTO formulas_fts(formulas_fts, rowid, name, usage)
  VALUES ('delete', old.rowid, old.name, COALESCE(old.usage, ''));
  INSERT INTO formulas_fts(rowid, name, usage)
  VALUES (new.rowid, new.name, COALESCE(new.usage, ''));
END;
