-- =========================================================================
-- MIGRACIÓN 019: CÓDIGO DE ASIGNATURA OPCIONAL EN TABLA_CURSO
-- =========================================================================
-- Hace opcional (nullable) la columna 'codigo' en 'tabla_curso', permitiendo
-- a los docentes registrar cursos sin definir obligatoriamente una sigla o código.

DO $$
BEGIN
    -- 1. Quitar la restricción NOT NULL de la columna codigo en tabla_curso si existe
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'tabla_curso'
          AND column_name = 'codigo'
          AND is_nullable = 'NO'
    ) THEN
        ALTER TABLE public.tabla_curso ALTER COLUMN codigo DROP NOT NULL;
    END IF;

    -- 2. Normalizar cadenas vacías existentes a NULL
    UPDATE public.tabla_curso
    SET codigo = NULL
    WHERE codigo IS NOT NULL AND TRIM(codigo) = '';

END $$;

-- 3. Documentación del campo en el catálogo PostgreSQL
COMMENT ON COLUMN public.tabla_curso.codigo IS 'Código o sigla identificadora de la asignatura (opcional, ej: COMP-412). Si no se define, almacena NULL.';
