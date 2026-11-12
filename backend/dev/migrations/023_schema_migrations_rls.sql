-- =========================================================================
-- MIGRACIÓN 023: Seguridad RLS para tabla de control _schema_migrations
-- =========================================================================
CREATE TABLE IF NOT EXISTS public._schema_migrations (
    id SERIAL PRIMARY KEY,
    version VARCHAR(255) NOT NULL UNIQUE,
    applied_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE public._schema_migrations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public._schema_migrations FROM anon, authenticated;
