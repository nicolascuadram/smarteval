-- =========================================================================
-- MIGRACIÓN 026: PERMITIR EDICIÓN DE METADATOS EN EVALUACIONES OCULTAS
-- =========================================================================
-- Resuelve la limitación de RLS WITH CHECK en UPDATE parciales sobre tabla_archivo:
-- En PostgreSQL, WITH CHECK solo evalúa NEW y no puede compararlo con OLD,
-- lo que bloqueaba la edición de metadatos (nombre, tipo_documento, qr_inyectado,
-- es_destacado) en archivos que ya eran VISIBLE bajo una evaluación OCULTO.
--
-- Solución híbrida:
-- 1. Trigger BEFORE INSERT OR UPDATE (fn_validar_visibilidad_archivo) que valida
--    INV-FILE-01 comparando OLD.estado_visibilidad IS DISTINCT FROM NEW.estado_visibilidad.
-- 2. Política RLS FOR UPDATE en tabla_archivo enfocada exclusivamente en
--    autorización de dominio (fn_puede_gestionar_evaluacion / fn_es_admin / service_role).
-- =========================================================================

-- 1. Función trigger SECURITY DEFINER con search_path endurecido
CREATE OR REPLACE FUNCTION public.fn_validar_visibilidad_archivo()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_eval_estado public.estado_evaluacion;
BEGIN
    IF (TG_OP = 'INSERT' AND NEW.estado_visibilidad = 'VISIBLE'::public.estado_visibilidad_archivo)
       OR (TG_OP = 'UPDATE' AND OLD.estado_visibilidad IS DISTINCT FROM NEW.estado_visibilidad
           AND NEW.estado_visibilidad = 'VISIBLE'::public.estado_visibilidad_archivo) THEN
        SELECT estado INTO v_eval_estado
        FROM public.tabla_evaluacion
        WHERE id = NEW.ref_evaluacion;

        IF v_eval_estado = 'OCULTO'::public.estado_evaluacion THEN
            RAISE EXCEPTION 'No es posible publicar un archivo como VISIBLE mientras la evaluación asociada esté OCULTO.';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.fn_validar_visibilidad_archivo() IS
'Impide insertar o transicionar un archivo a VISIBLE mientras su evaluación asociada se encuentre en estado OCULTO, permitiendo editar metadatos de archivos ya visibles.';

DROP TRIGGER IF EXISTS trg_validar_visibilidad_archivo ON public.tabla_archivo;
CREATE TRIGGER trg_validar_visibilidad_archivo
    BEFORE INSERT OR UPDATE ON public.tabla_archivo
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_validar_visibilidad_archivo();

-- 2. Actualizar política RLS FOR UPDATE en tabla_archivo (delegando transición al trigger)
DROP POLICY IF EXISTS "Permitir actualizar archivos" ON public.tabla_archivo;

CREATE POLICY "Permitir actualizar archivos"
ON public.tabla_archivo
FOR UPDATE
TO authenticated
USING (
    public.fn_puede_gestionar_evaluacion(ref_evaluacion, (SELECT auth.uid()))
    OR public.fn_es_admin((SELECT auth.uid()))
    OR CURRENT_USER = 'service_role'
)
WITH CHECK (
    public.fn_puede_gestionar_evaluacion(ref_evaluacion, (SELECT auth.uid()))
    OR public.fn_es_admin((SELECT auth.uid()))
    OR CURRENT_USER = 'service_role'
);
