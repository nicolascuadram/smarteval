-- =========================================================================
-- MIGRACIÓN 004: BÚSQUEDA HÍBRIDA RAG (DENSE VECTOR + FULL TEXT SEARCH CON RRF)
-- =========================================================================

-- 1. Agregar columna tsv generada para búsqueda léxica (BM25/FTS en español)
ALTER TABLE public.tabla_vector 
ADD COLUMN IF NOT EXISTS tsv tsvector 
GENERATED ALWAYS AS (to_tsvector('spanish', content)) STORED;

-- 2. Índice GIN sobre columna tsv para búsquedas textuales de altísima velocidad
CREATE INDEX IF NOT EXISTS idx_tabla_vector_tsv ON public.tabla_vector USING gin(tsv);

-- 3. Función RPC match_documents_hybrid con Reciprocal Rank Fusion (RRF)
CREATE OR REPLACE FUNCTION public.match_documents_hybrid (
    query_text TEXT,
    query_embedding VECTOR,
    match_count INT DEFAULT 10,
    filter JSONB DEFAULT '{}'::jsonb,
    rrf_k INT DEFAULT 60
)
RETURNS TABLE (
    id UUID,
    content TEXT,
    metadata JSONB,
    similarity FLOAT
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    WITH dense_search AS (
        SELECT
            tv.id,
            ROW_NUMBER() OVER (ORDER BY tv.embedding <=> query_embedding) AS rank,
            (1 - (tv.embedding <=> query_embedding)) AS vector_similarity
        FROM public.tabla_vector tv
        WHERE tv.metadata @> filter
          AND tv.embedding IS NOT NULL
        ORDER BY tv.embedding <=> query_embedding
        LIMIT GREATEST(match_count * 2, 20)
    ),
    sparse_search AS (
        SELECT
            tv.id,
            ROW_NUMBER() OVER (ORDER BY ts_rank_cd(tv.tsv, plainto_tsquery('spanish', query_text)) DESC) AS rank
        FROM public.tabla_vector tv
        WHERE tv.metadata @> filter
          AND query_text IS NOT NULL 
          AND TRIM(query_text) <> ''
          AND tv.tsv @@ plainto_tsquery('spanish', query_text)
        ORDER BY ts_rank_cd(tv.tsv, plainto_tsquery('spanish', query_text)) DESC
        LIMIT GREATEST(match_count * 2, 20)
    ),
    combined AS (
        SELECT
            COALESCE(d.id, s.id) AS id,
            -- Reciprocal Rank Fusion (RRF): Ponderación 60% Dense + 40% Sparse
            (COALESCE(0.6 / (rrf_k + d.rank), 0.0) + COALESCE(0.4 / (rrf_k + s.rank), 0.0))::FLOAT AS rrf_score
        FROM dense_search d
        FULL OUTER JOIN sparse_search s ON d.id = s.id
    )
    SELECT
        tv.id,
        tv.content,
        tv.metadata,
        c.rrf_score AS similarity
    FROM combined c
    JOIN public.tabla_vector tv ON tv.id = c.id
    ORDER BY c.rrf_score DESC
    LIMIT match_count;
END;
$$;

-- 4. Otorgar permisos de ejecución para roles de Supabase
GRANT EXECUTE ON FUNCTION public.match_documents_hybrid(TEXT, VECTOR, INT, JSONB, INT) TO anon, authenticated, service_role;
