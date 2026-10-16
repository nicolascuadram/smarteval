-- =========================================================================
-- MIGRACIÓN 006: SEGURIDAD Y CONTROL DE ACCESO A ARCHIVOS OCULTOS
-- =========================================================================
-- Permite que los archivos con fecha_disponibilidad futura solo puedan ser
-- leídos por el creador del archivo, el docente titular del curso,
-- co-docentes/ayudantes (tabla_gestor_curso) y administradores.
-- Los estudiantes y público general solo ven archivos con fecha cumplida.

-- 1. Función de autorización de gestor sobre una evaluación
CREATE OR REPLACE FUNCTION public.fn_puede_gestionar_evaluacion(p_eval_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF p_user_id IS NULL THEN
        RETURN FALSE;
    END IF;

    -- A. Verificar si es Administrador del sistema
    IF EXISTS (
        SELECT 1 
        FROM public.tabla_usuario 
        WHERE id = p_user_id AND rol = 'ADMIN'
    ) THEN
        RETURN TRUE;
    END IF;

    -- B. Verificar si es el creador de la evaluación
    IF EXISTS (
        SELECT 1 
        FROM public.tabla_evaluacion 
        WHERE id = p_eval_id AND ref_gestor = p_user_id
    ) THEN
        RETURN TRUE;
    END IF;

    -- C. Verificar si es el docente titular del curso o co-docente/ayudante registrado
    IF EXISTS (
        SELECT 1 
        FROM public.tabla_evaluacion e
        JOIN public.tabla_curso c ON e.ref_curso = c.id
        LEFT JOIN public.tabla_gestor_curso gc ON gc.ref_curso = c.id AND gc.ref_usuario = p_user_id
        WHERE e.id = p_eval_id
          AND (c.ref_docente = p_user_id OR gc.id IS NOT NULL)
    ) THEN
        RETURN TRUE;
    END IF;

    RETURN FALSE;
END;
$$;

COMMENT ON FUNCTION public.fn_puede_gestionar_evaluacion IS 'Determina si un usuario tiene permisos de gestión (titular, creador, co-docente, ayudante o admin) sobre una evaluación.';

-- 2. Actualizar política RLS de lectura en tabla_archivo
DROP POLICY IF EXISTS "Permitir lectura de archivos" ON public.tabla_archivo;
DROP POLICY IF EXISTS "Permitir lectura de archivos disponibles o gestionados" ON public.tabla_archivo;

CREATE POLICY "Permitir lectura de archivos disponibles o gestionados" 
ON public.tabla_archivo 
FOR SELECT 
USING (
    -- Caso 1: Archivo públicamente disponible (sin restricción o fecha ya alcanzada)
    (fecha_disponibilidad IS NULL OR fecha_disponibilidad <= NOW())
    OR
    -- Caso 2: Usuario autenticado con permisos de gestión
    (
        auth.uid() IS NOT NULL AND (
            ref_gestor = auth.uid()
            OR public.fn_puede_gestionar_evaluacion(ref_evaluacion, auth.uid())
        )
    )
);
