-- =========================================================================
-- MIGRACIÓN 005: FILTRADO DE CONTEXTO RAG POR DOCUMENTOS SELECCIONADOS
-- =========================================================================
-- Permite que la búsqueda semántica e híbrida restrinja los fragmentos
-- exclusivamente a una lista de identificadores de archivos (UUID[])
-- seleccionados por el docente para una evaluación en específico.

-- 1. Actualizar RPC match_documents_hybrid con parámetro archivos_filter
CREATE OR REPLACE FUNCTION public.match_documents_hybrid (
    query_text TEXT,
    query_embedding VECTOR,
    match_count INT DEFAULT 10,
    filter JSONB DEFAULT '{}'::jsonb,
    rrf_k INT DEFAULT 60,
    archivos_filter UUID[] DEFAULT NULL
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
          AND (archivos_filter IS NULL OR tv.ref_archivo = ANY(archivos_filter))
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
          AND (archivos_filter IS NULL OR tv.ref_archivo = ANY(archivos_filter))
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

-- 2. Actualizar función fallback match_documents con parámetro archivos_filter
CREATE OR REPLACE FUNCTION public.match_documents (
    query_embedding VECTOR,
    match_count INT DEFAULT 10,
    filter JSONB DEFAULT '{}'::jsonb,
    archivos_filter UUID[] DEFAULT NULL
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
    SELECT
        tabla_vector.id,
        tabla_vector.content,
        tabla_vector.metadata,
        (1 - (tabla_vector.embedding <=> query_embedding))::FLOAT AS similarity
    FROM public.tabla_vector
    WHERE tabla_vector.metadata @> filter
      AND (archivos_filter IS NULL OR tabla_vector.ref_archivo = ANY(archivos_filter))
      AND tabla_vector.embedding IS NOT NULL
    ORDER BY tabla_vector.embedding <=> query_embedding
    LIMIT match_count;
END;
$$;

-- 3. Otorgar permisos de ejecución para roles de Supabase
GRANT EXECUTE ON FUNCTION public.match_documents_hybrid(TEXT, VECTOR, INT, JSONB, INT, UUID[]) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.match_documents(VECTOR, INT, JSONB, UUID[]) TO anon, authenticated, service_role;
