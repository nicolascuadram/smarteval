-- =========================================================================
-- MIGRACIÓN 018: ARCHIVO DESTACADO EN EVALUACIONES
-- =========================================================================

-- 1. Agregar columna es_destacado a tabla_archivo si no existe
ALTER TABLE public.tabla_archivo 
ADD COLUMN IF NOT EXISTS es_destacado BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.tabla_archivo.es_destacado IS 'Indica si el archivo es el material oficial destacado de la evaluación (máximo 1 DOCUMENTO y 1 INSTRUMENTO por evaluación).';

-- 2. Índice único parcial: máximo 1 Documento y 1 Instrumento destacado por evaluación
CREATE UNIQUE INDEX IF NOT EXISTS idx_archivo_destacado_unico 
ON public.tabla_archivo (ref_evaluacion, tipo_documento) 
WHERE es_destacado = true AND tipo_documento IN ('DOCUMENTO', 'INSTRUMENTO');

-- 3. Función RPC atómica para alternar o fijar el archivo destacado
CREATE OR REPLACE FUNCTION public.fn_asignar_archivo_destacado(p_archivo_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_eval_id UUID;
    v_tipo_doc public.tipo_documento_academico;
    v_es_destacado BOOLEAN;
BEGIN
    SELECT ref_evaluacion, tipo_documento, es_destacado 
    INTO v_eval_id, v_tipo_doc, v_es_destacado
    FROM public.tabla_archivo
    WHERE id = p_archivo_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Archivo no encontrado: %', p_archivo_id;
    END IF;

    IF v_tipo_doc NOT IN ('DOCUMENTO', 'INSTRUMENTO') THEN
        RAISE EXCEPTION 'Solo los archivos de tipo DOCUMENTO o INSTRUMENTO pueden ser destacados';
    END IF;

    -- Si ya es destacado, desmarcarlo
    IF v_es_destacado THEN
        UPDATE public.tabla_archivo
        SET es_destacado = false, updated_at = NOW()
        WHERE id = p_archivo_id;
        RETURN false;
    END IF;

    -- Desmarcar cualquier otro archivo destacado del mismo tipo en la evaluación
    UPDATE public.tabla_archivo
    SET es_destacado = false, updated_at = NOW()
    WHERE ref_evaluacion = v_eval_id
      AND tipo_documento = v_tipo_doc
      AND es_destacado = true;

    -- Marcar el archivo actual como destacado
    UPDATE public.tabla_archivo
    SET es_destacado = true, updated_at = NOW()
    WHERE id = p_archivo_id;

    RETURN true;
END;
$$;

COMMENT ON FUNCTION public.fn_asignar_archivo_destacado(UUID) IS 
'Alterna el estado destacado de un archivo oficial (DOCUMENTO o INSTRUMENTO), garantizando atómicamente la unicidad por evaluación.';

GRANT EXECUTE ON FUNCTION public.fn_asignar_archivo_destacado(UUID) TO authenticated, service_role;
