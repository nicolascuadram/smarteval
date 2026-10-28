-- =========================================================================
-- MIGRACIÓN 012: MODELO DE VISIBILIDAD DE EVALUACIONES (OCULTO / VISIBLE)
-- =========================================================================
-- Esta migración:
-- 1. Transiciona el tipo public.estado_evaluacion al modelo binario ('OCULTO', 'VISIBLE').
-- 2. Migra los datos de public.tabla_evaluacion:
--    - 'ACTIVA' pasa a 'VISIBLE'.
--    - 'PENDIENTE', 'PROGRAMADA' y 'FINALIZADA' pasan a 'OCULTO'.
-- 3. Asigna 'OCULTO' como valor por defecto en public.tabla_evaluacion.estado.
-- 4. Actualiza las políticas RLS en public.tabla_evaluacion y public.tabla_archivo
--    para garantizar que las evaluaciones y archivos en estado 'OCULTO' nunca
--    sean legibles por estudiantes ni usuarios no autorizados.
-- 5. Crea un índice de rendimiento para consultas por curso y visibilidad.
-- =========================================================================

-- 1. Eliminar temporalmente el valor por defecto de tabla_evaluacion.estado
ALTER TABLE public.tabla_evaluacion 
    ALTER COLUMN estado DROP DEFAULT;

-- 2. Convertir la columna a VARCHAR para permitir la recreación del enum
ALTER TABLE public.tabla_evaluacion 
    ALTER COLUMN estado TYPE VARCHAR(50);

-- 3. Mapeo seguro de datos existentes
UPDATE public.tabla_evaluacion 
SET estado = CASE 
    WHEN estado = 'ACTIVA' THEN 'VISIBLE'
    ELSE 'OCULTO'
END;

-- 4. Crear nuevo tipo enumerado y reemplazar el anterior
DROP TYPE IF EXISTS public.estado_evaluacion_new;
CREATE TYPE public.estado_evaluacion_new AS ENUM ('OCULTO', 'VISIBLE');

ALTER TABLE public.tabla_evaluacion 
    ALTER COLUMN estado TYPE public.estado_evaluacion_new 
    USING estado::public.estado_evaluacion_new;

DROP TYPE IF EXISTS public.estado_evaluacion;
ALTER TYPE public.estado_evaluacion_new RENAME TO estado_evaluacion;

-- 5. Asignar 'OCULTO' como valor por defecto
ALTER TABLE public.tabla_evaluacion 
    ALTER COLUMN estado SET DEFAULT 'OCULTO'::public.estado_evaluacion;

COMMENT ON COLUMN public.tabla_evaluacion.estado IS 'Estado de visibilidad de la evaluación: OCULTO (por defecto, repositorio privado en preparación) o VISIBLE (disponible para el curso y accesible por código QR).';

-- 6. Índice de rendimiento para consultas de evaluaciones por curso y visibilidad
CREATE INDEX IF NOT EXISTS idx_evaluacion_curso_estado 
    ON public.tabla_evaluacion(ref_curso, estado);

-- 7. Actualizar RLS en public.tabla_evaluacion: solo lectura si es VISIBLE o si el usuario es gestor/docente
DROP POLICY IF EXISTS "Permitir lectura de evaluaciones a todos" ON public.tabla_evaluacion;
DROP POLICY IF EXISTS "Permitir lectura de evaluaciones publicas o gestionadas" ON public.tabla_evaluacion;

CREATE POLICY "Permitir lectura de evaluaciones publicas o gestionadas" 
ON public.tabla_evaluacion 
FOR SELECT 
USING (
    estado = 'VISIBLE'::public.estado_evaluacion
    OR (
        (SELECT auth.uid()) IS NOT NULL AND (
            ref_gestor = (SELECT auth.uid())
            OR public.fn_puede_gestionar_evaluacion(id, (SELECT auth.uid()))
        )
    )
    OR CURRENT_USER = 'service_role'
);

-- 8. Reforzar RLS en public.tabla_archivo: vinculación estricta de visibilidad con tabla_evaluacion
DROP POLICY IF EXISTS "Permitir lectura de archivos" ON public.tabla_archivo;
DROP POLICY IF EXISTS "Permitir lectura de archivos disponibles o gestionados" ON public.tabla_archivo;

CREATE POLICY "Permitir lectura de archivos disponibles o gestionados" 
ON public.tabla_archivo 
FOR SELECT 
USING (
    (
        (
            estado_visibilidad = 'VISIBLE'::public.estado_visibilidad_archivo
            OR (
                estado_visibilidad = 'PROGRAMADO'::public.estado_visibilidad_archivo
                AND fecha_disponibilidad IS NOT NULL
                AND fecha_disponibilidad <= NOW()
            )
        )
        AND EXISTS (
            SELECT 1 
            FROM public.tabla_evaluacion e 
            WHERE e.id = tabla_archivo.ref_evaluacion 
              AND e.estado = 'VISIBLE'::public.estado_evaluacion
        )
        AND public.fn_puede_estudiante_acceder_evaluacion(
            ref_evaluacion, 
            (SELECT correo FROM public.tabla_usuario WHERE id = (SELECT auth.uid()))
        )
    )
    OR
    (
        (SELECT auth.uid()) IS NOT NULL AND (
            ref_gestor = (SELECT auth.uid())
            OR public.fn_puede_gestionar_evaluacion(ref_evaluacion, (SELECT auth.uid()))
        )
    )
    OR CURRENT_USER = 'service_role'
);
