-- =========================================================================
-- MIGRACIÓN 018: ARCHIVO DESTACADO Y ACCESOS A NIVEL DE CURSO
-- =========================================================================

-- 1. Agregar columna es_destacado a tabla_archivo
ALTER TABLE public.tabla_archivo 
ADD COLUMN IF NOT EXISTS es_destacado BOOLEAN NOT NULL DEFAULT false;

-- 2. Índice único parcial: máximo 1 Documento y 1 Instrumento destacado por evaluación
CREATE UNIQUE INDEX IF NOT EXISTS idx_archivo_destacado_unico 
ON public.tabla_archivo (ref_evaluacion, tipo_documento) 
WHERE es_destacado = true AND tipo_documento IN ('DOCUMENTO', 'INSTRUMENTO');

COMMENT ON COLUMN public.tabla_archivo.es_destacado IS 'Indica si el archivo es el material oficial destacado de la evaluación (máximo 1 DOCUMENTO y 1 INSTRUMENTO por evaluación).';

-- 3. Adaptar tabla_acceso para permitir accesos a nivel de curso
ALTER TABLE public.tabla_acceso 
ALTER COLUMN ref_evaluacion DROP NOT NULL;

ALTER TABLE public.tabla_acceso 
ADD COLUMN IF NOT EXISTS ref_curso UUID REFERENCES public.tabla_curso(id) ON DELETE CASCADE;

-- Restricción para garantizar que al menos una referencia (evaluación o curso) esté presente
ALTER TABLE public.tabla_acceso 
DROP CONSTRAINT IF EXISTS chk_acceso_destino;

ALTER TABLE public.tabla_acceso 
ADD CONSTRAINT chk_acceso_destino 
CHECK (ref_evaluacion IS NOT NULL OR ref_curso IS NOT NULL);

-- Índice para consultas y métricas de accesos a nivel de curso
CREATE INDEX IF NOT EXISTS idx_accesos_curso_fecha 
ON public.tabla_acceso(ref_curso, created_at DESC) 
WHERE ref_curso IS NOT NULL;

-- 4. Actualizar política RLS de tabla_acceso para contemplar accesos a nivel de curso
DROP POLICY IF EXISTS "Lectura de accesos propios o del curso" ON public.tabla_acceso;

CREATE POLICY "Lectura de accesos propios o del curso"
ON public.tabla_acceso
FOR SELECT
USING (
    (SELECT auth.uid()) IS NOT NULL AND (
        ref_usuario = (SELECT auth.uid())
        OR (ref_evaluacion IS NOT NULL AND EXISTS (
            SELECT 1 
            FROM public.tabla_evaluacion e
            WHERE e.id = tabla_acceso.ref_evaluacion 
              AND (
                  e.ref_gestor = (SELECT auth.uid()) 
                  OR public.fn_puede_ver_gestores_curso(e.ref_curso, (SELECT auth.uid()))
              )
        ))
        OR (ref_curso IS NOT NULL AND public.fn_puede_ver_gestores_curso(tabla_acceso.ref_curso, (SELECT auth.uid())))
        OR EXISTS (
            SELECT 1 
            FROM public.tabla_usuario 
            WHERE id = (SELECT auth.uid()) AND rol = 'ADMIN'
        )
    )
);

-- 5. Función RPC atómica para alternar o fijar el archivo destacado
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
