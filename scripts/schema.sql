-- ═══════════════════════════════════════════════════════════════
-- TABLE: topics
-- ═══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS topics (
    id TEXT PRIMARY KEY,
    level SMALLINT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    weight TEXT NOT NULL,
    study_hours TEXT,
    sort_order SMALLINT NOT NULL DEFAULT 0,
    short_title TEXT,
    icon_name TEXT,
    is_published BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_topics_level ON topics(level);
CREATE INDEX IF NOT EXISTS idx_topics_level_sort ON topics(level, sort_order);

-- ═══════════════════════════════════════════════════════════════
-- TABLE: modules
-- ═══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS modules (
    id TEXT NOT NULL,
    topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
    number SMALLINT NOT NULL,
    title TEXT NOT NULL,
    study_time TEXT,
    is_published BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (id, topic_id)
);

CREATE INDEX IF NOT EXISTS idx_modules_topic ON modules(topic_id);
CREATE INDEX IF NOT EXISTS idx_modules_topic_number ON modules(topic_id, number);

-- ═══════════════════════════════════════════════════════════════
-- TABLE: learning_outcomes
-- ═══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS learning_outcomes (
    id TEXT NOT NULL,
    module_id TEXT NOT NULL,
    topic_id TEXT NOT NULL,
    los_code TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    icon TEXT,
    color TEXT,
    sort_order SMALLINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (id, module_id, topic_id)
);

CREATE INDEX IF NOT EXISTS idx_los_module ON learning_outcomes(module_id, topic_id);

-- ═══════════════════════════════════════════════════════════════
-- TABLE: concepts
-- ═══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS concepts (
    id TEXT NOT NULL,
    los_id TEXT NOT NULL,
    module_id TEXT NOT NULL,
    topic_id TEXT NOT NULL,
    text TEXT NOT NULL,
    concept_type TEXT NOT NULL,
    details TEXT,
    sort_order SMALLINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (id, los_id, module_id, topic_id)
);

CREATE INDEX IF NOT EXISTS idx_concepts_los ON concepts(los_id, module_id, topic_id);

-- ═══════════════════════════════════════════════════════════════
-- TABLE: formulas
-- ═══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS formulas (
    id TEXT NOT NULL,
    los_id TEXT NOT NULL,
    module_id TEXT NOT NULL,
    topic_id TEXT NOT NULL,
    name TEXT NOT NULL,
    latex TEXT,
    formula_text TEXT,
    variables JSONB,
    usage TEXT,
    description TEXT,
    sort_order SMALLINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (id, los_id, module_id, topic_id)
);

CREATE INDEX IF NOT EXISTS idx_formulas_los ON formulas(los_id, module_id, topic_id);

-- ═══════════════════════════════════════════════════════════════
-- FUNCTION: rls_auto_enable
-- ═══════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.rls_auto_enable()
RETURNS event_trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  obj record;
BEGIN
  FOR obj IN SELECT * FROM pg_event_trigger_ddl_commands() WHERE command_tag = 'CREATE TABLE'
  LOOP
    EXECUTE format('ALTER TABLE %I.%I ENABLE ROW LEVEL SECURITY;', obj.schema_name, obj.object_identity);
  END LOOP;
END;
$$;

-- Secure the function by revoking public execute privileges
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM anon;
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM authenticated;

-- Event trigger to execute the function on CREATE TABLE
DROP EVENT TRIGGER IF EXISTS rls_auto_enable_trigger;
CREATE EVENT TRIGGER rls_auto_enable_trigger
ON ddl_command_end
WHEN TAG IN ('CREATE TABLE')
EXECUTE FUNCTION public.rls_auto_enable();
