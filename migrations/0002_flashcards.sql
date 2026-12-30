-- ═════════════════════════════════════════════════════════════════════════════
-- Flashcards
--
-- Additive only: no existing table changes.
--
-- There are deliberately no foreign keys. The notes are reseeded with deletes, and a cascade
-- from them would take cards with it. Students' saved progress points at card ids, so a card
-- is retired, never deleted, and its id is never reused.
-- ═════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS flashcards (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL,
  module_id TEXT NOT NULL,
  los_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('recall', 'trap', 'formula', 'gap')),
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  reason TEXT NOT NULL,
  hint TEXT,
  choices TEXT CHECK (choices IS NULL OR json_valid(choices)), -- JSON array, trap cards only
  latex TEXT,
  concept_id TEXT, -- the note this card was written from
  formula_id TEXT,
  curriculum_year INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1, -- raised when the meaning changes, so the card is due again
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'live', 'retired')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_flashcards_module
  ON flashcards(topic_id, module_id, status, sort_order);
