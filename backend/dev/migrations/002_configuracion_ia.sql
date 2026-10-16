-- =========================================================================
-- MIGRACIÓN: CONFIGURACIÓN GLOBAL DE INTELIGENCIA ARTIFICIAL
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.tabla_configuracion_ia (
    id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    openrouter_api_key TEXT,
    modelo_embedding VARCHAR(100) DEFAULT 'openai/text-embedding-3-small' NOT NULL,
    dimension_embedding INT DEFAULT 1536 NOT NULL,
    modelo_vlm VARCHAR(100) DEFAULT 'google/gemini-2.5-flash' NOT NULL,
    modelo_llm_defecto VARCHAR(100) DEFAULT 'google/gemini-2.5-flash' NOT NULL,
    modelos_llm_disponibles JSONB DEFAULT '[
        {"id": "google/gemini-2.5-flash", "nombre": "Gemini 2.5 Flash", "es_defecto": true, "es_gratuito": false, "descripcion": "Rápido y excelente precisión para rúbricas"},
        {"id": "deepseek/deepseek-v4-flash:free", "nombre": "DeepSeek V4 Flash (Free)", "es_defecto": false, "es_gratuito": true, "descripcion": "Gratuito, veloz y excelente razonamiento"},
        {"id": "google/gemma-4-31b:free", "nombre": "Gemma 4 31B (Free)", "es_defecto": false, "es_gratuito": true, "descripcion": "Gratuito, sobresaliente en seguimiento de instrucciones"},
        {"id": "qwen/qwen3.8-27b:free", "nombre": "Qwen 3.8 27B (Free)", "es_defecto": false, "es_gratuito": true, "descripcion": "Gratuito, gran solidez en esquemas estructurados"}
    ]'::jsonb NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_by UUID REFERENCES public.tabla_usuario(id)
);

COMMENT ON TABLE public.tabla_configuracion_ia IS 'Configuración global de Inteligencia Artificial del sistema (patrón Singleton id=1).';

-- Registro inicial por defecto
INSERT INTO public.tabla_configuracion_ia (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- Habilitar Row Level Security
ALTER TABLE public.tabla_configuracion_ia ENABLE ROW LEVEL SECURITY;

-- Política RLS: Solo ADMIN puede consultar o modificar la configuración
DROP POLICY IF EXISTS admin_manage_config_ia ON public.tabla_configuracion_ia;
CREATE POLICY admin_manage_config_ia ON public.tabla_configuracion_ia
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.tabla_usuario
            WHERE tabla_usuario.id = auth.uid() AND tabla_usuario.rol = 'ADMIN'
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.tabla_usuario
            WHERE tabla_usuario.id = auth.uid() AND tabla_usuario.rol = 'ADMIN'
        )
    );

-- Función para cambiar dimensión de embeddings dinámicamente
CREATE OR REPLACE FUNCTION public.cambiar_dimension_embeddings(nueva_dimension INT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- 1. Vaciar vectores existentes
    TRUNCATE TABLE public.tabla_vector;
    
    -- 2. Alterar columna embedding
    EXECUTE format('ALTER TABLE public.tabla_vector ALTER COLUMN embedding TYPE VECTOR(%s);', nueva_dimension);
    
    -- 3. Recrear match_documents con nueva dimensión
    EXECUTE format('
        CREATE OR REPLACE FUNCTION public.match_documents (
            query_embedding VECTOR(%s),
            match_count INT DEFAULT 10,
            filter JSONB DEFAULT ''{}''::jsonb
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
                1 - (tabla_vector.embedding <=> query_embedding) AS similarity
            FROM public.tabla_vector
            WHERE tabla_vector.metadata @> filter
            ORDER BY tabla_vector.embedding <=> query_embedding
            LIMIT match_count;
        END;
        $func$;
    ', nueva_dimension);

    -- 4. Actualizar la tabla de configuración
    UPDATE public.tabla_configuracion_ia
    SET dimension_embedding = nueva_dimension, updated_at = NOW()
    WHERE id = 1;

    -- 5. Marcar archivos como NOT_INDEXED para que se re-indexen
    UPDATE public.tabla_archivo
    SET estado_indexacion = 'NOT_INDEXED'
    WHERE id IS NOT NULL;
END;
$$;

