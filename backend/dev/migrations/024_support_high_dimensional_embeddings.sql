-- =========================================================================
-- MIGRACIÓN 024: Soporte de Alta Dimensionalidad para Embeddings (> 2000 dimensiones)
-- =========================================================================
-- Reemplaza la función RPC cambiar_dimension_embeddings con indexación condicional
-- para evitar el error de límite de 2000 dimensiones de HNSW en pgvector (SQLSTATE 54000).

CREATE OR REPLACE FUNCTION public.cambiar_dimension_embeddings(nueva_dimension INT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    -- 1. Vaciar la tabla de vectores previa para evitar incompatibilidad de dimensiones
    TRUNCATE TABLE public.tabla_vector;

    -- 2. Eliminar el índice HNSW existente para permitir la alteración a cualquier dimensión (hasta 16.000)
    DROP INDEX IF EXISTS public.idx_contexto_embeddings_hnsw;

    -- 3. Modificar la columna al nuevo tamaño vectorial
    EXECUTE format('ALTER TABLE public.tabla_vector ALTER COLUMN embedding TYPE VECTOR(%s);', nueva_dimension);

    -- 4. Recrear el índice HNSW únicamente si la dimensión es soportada (<= 2000 dimensiones)
    -- Si la dimensión es mayor a 2000 (ej. 2048, 3072, 4096), pgvector realiza búsqueda exacta KNN (Sequential Scan SIMD)
    -- con 100% de recall y altísimo rendimiento en la escala del sistema.
    IF nueva_dimension <= 2000 THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_contexto_embeddings_hnsw ON public.tabla_vector USING hnsw (embedding vector_cosine_ops);';
    END IF;

    -- 5. Recrear match_documents con la nueva dimensión
    EXECUTE format('
        CREATE OR REPLACE FUNCTION public.match_documents (
            query_embedding VECTOR(%s),
            match_count INT DEFAULT 10,
            filter JSONB DEFAULT ''{}''::jsonb,
            archivos_filter UUID[] DEFAULT NULL
        )
        RETURNS TABLE (
            id UUID,
            content TEXT,
            metadata JSONB,
            similarity FLOAT
        )
        LANGUAGE plpgsql
        AS $func$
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
        $func$;
    ', nueva_dimension);

    -- 6. Actualizar configuración global
    UPDATE public.tabla_configuracion_ia
    SET dimension_embedding = nueva_dimension, updated_at = NOW()
    WHERE id = 1;

    -- 7. Invalidar estado de indexación de archivos
    UPDATE public.tabla_archivo
    SET estado_indexacion = 'NOT_INDEXED'
    WHERE id IS NOT NULL;
END;
$$;
