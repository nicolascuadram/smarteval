-- =========================================================================
-- MIGRACIÓN 011: MODELO DE 3 ESTADOS DE VISIBILIDAD DE ARCHIVOS
-- =========================================================================
-- Esta migración:
-- 1. Crea el tipo enumerado public.estado_visibilidad_archivo ('OCULTO', 'VISIBLE', 'PROGRAMADO').
-- 2. Añade la columna estado_visibilidad a public.tabla_archivo con valor por defecto 'OCULTO'.
-- 3. Migra los archivos existentes según su fecha_disponibilidad previa.
-- 4. Crea un índice compuesto para acelerar las consultas de visibilidad y programación.
-- 5. Actualiza la política RLS en public.tabla_archivo para garantizar que los archivos
--    en estado 'OCULTO' o 'PROGRAMADO' futuro nunca sean accesibles para estudiantes.
-- =========================================================================

-- 1. Tipo enumerado de estado de visibilidad
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'estado_visibilidad_archivo') THEN
        CREATE TYPE public.estado_visibilidad_archivo AS ENUM ('OCULTO', 'VISIBLE', 'PROGRAMADO');
    END IF;
END $$;

-- 2. Añadir columna estado_visibilidad con valor por defecto 'OCULTO'
ALTER TABLE public.tabla_archivo 
    ADD COLUMN IF NOT EXISTS estado_visibilidad public.estado_visibilidad_archivo NOT NULL DEFAULT 'OCULTO'::public.estado_visibilidad_archivo;

COMMENT ON COLUMN public.tabla_archivo.estado_visibilidad IS 'Estado explícito de visibilidad del documento: OCULTO (por defecto, privado para docentes), VISIBLE (disponible de inmediato) o PROGRAMADO (se revela automáticamente al cumplirse fecha_disponibilidad).';

-- 3. Migración segura de archivos preexistentes:
--    - Si tenían fecha_disponibilidad futura -> 'PROGRAMADO'
--    - Si no tenían fecha o ya se cumplió -> 'VISIBLE'
UPDATE public.tabla_archivo 
SET estado_visibilidad = CASE 
    WHEN fecha_disponibilidad IS NOT NULL AND fecha_disponibilidad > NOW() THEN 'PROGRAMADO'::public.estado_visibilidad_archivo
    ELSE 'VISIBLE'::public.estado_visibilidad_archivo 
END;

-- 4. Índice de rendimiento para consultas de visibilidad por evaluación y revelación programada
CREATE INDEX IF NOT EXISTS idx_archivos_evaluacion_visibilidad 
    ON public.tabla_archivo(ref_evaluacion, estado_visibilidad, fecha_disponibilidad);

-- 5. Actualización de Política RLS de lectura en public.tabla_archivo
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
