-- =========================================================================
-- MIGRACIÓN 015: CORRECCIÓN Y REFUERZO DE POLÍTICAS RLS EN TABLA_EVALUACION
-- =========================================================================
-- Resuelve el error 403 Forbidden / 'new row violates row-level security policy'
-- al crear evaluaciones con RETURNING / select=* en PostgREST.
-- 1. Declara la función fn_puede_gestionar_evaluacion antes de cualquier uso.
-- 2. Elimina dependencias circulares en la política SELECT de tabla_evaluacion,
--    permitiendo lectura inmediata tanto al creador (ref_gestor), al docente titular
--    del curso, a co-docentes/ayudantes registrados y administradores.
-- 3. Refuerza las políticas INSERT, UPDATE y DELETE de tabla_evaluacion con permisos de gestión de curso.
-- =========================================================================

-- 1. Asegurar función auxiliar de gestión de evaluación (SECURITY DEFINER)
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

    -- A. Administrador del sistema
    IF EXISTS (
        SELECT 1 
        FROM public.tabla_usuario 
        WHERE id = p_user_id AND rol = 'ADMIN'
    ) THEN
        RETURN TRUE;
    END IF;

    -- B. Creador de la evaluación
    IF EXISTS (
        SELECT 1 
        FROM public.tabla_evaluacion 
        WHERE id = p_eval_id AND ref_gestor = p_user_id
    ) THEN
        RETURN TRUE;
    END IF;

    -- C. Docente titular del curso o co-docente/ayudante registrado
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

-- 2. Recrear políticas de tabla_evaluacion
ALTER TABLE public.tabla_evaluacion ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir lectura de evaluaciones a todos" ON public.tabla_evaluacion;
DROP POLICY IF EXISTS "Permitir lectura de evaluaciones publicas o gestionadas" ON public.tabla_evaluacion;
DROP POLICY IF EXISTS "Permitir crear evaluaciones" ON public.tabla_evaluacion;
DROP POLICY IF EXISTS "Permitir actualizar evaluaciones" ON public.tabla_evaluacion;
DROP POLICY IF EXISTS "Permitir eliminar evaluaciones" ON public.tabla_evaluacion;

-- SELECT: visible si es VISIBLE, o si el usuario autenticado es creador, docente titular, ayudante o admin
CREATE POLICY "Permitir lectura de evaluaciones publicas o gestionadas" 
ON public.tabla_evaluacion 
FOR SELECT 
USING (
    estado = 'VISIBLE'::public.estado_evaluacion
    OR (
        (SELECT auth.uid()) IS NOT NULL AND (
            ref_gestor = (SELECT auth.uid())
            OR EXISTS (
                SELECT 1 FROM public.tabla_curso c
                WHERE c.id = tabla_evaluacion.ref_curso
                  AND (
                      c.ref_docente = (SELECT auth.uid())
                      OR EXISTS (
                          SELECT 1 FROM public.tabla_gestor_curso gc
                          WHERE gc.ref_curso = c.id AND gc.ref_usuario = (SELECT auth.uid())
                      )
                  )
            )
            OR EXISTS (
                SELECT 1 FROM public.tabla_usuario u
                WHERE u.id = (SELECT auth.uid()) AND u.rol = 'ADMIN'
            )
        )
    )
    OR CURRENT_USER = 'service_role'
);

-- INSERT: Permite crear si el usuario es creador, docente titular del curso, ayudante del curso o admin
CREATE POLICY "Permitir crear evaluaciones" 
ON public.tabla_evaluacion 
FOR INSERT 
WITH CHECK (
    (SELECT auth.uid()) IS NOT NULL AND (
        ref_gestor = (SELECT auth.uid())
        OR EXISTS (
            SELECT 1 FROM public.tabla_curso c
            WHERE c.id = tabla_evaluacion.ref_curso
              AND (
                  c.ref_docente = (SELECT auth.uid())
                  OR EXISTS (
                      SELECT 1 FROM public.tabla_gestor_curso gc
                      WHERE gc.ref_curso = c.id AND gc.ref_usuario = (SELECT auth.uid())
                  )
              )
        )
        OR EXISTS (
            SELECT 1 FROM public.tabla_usuario u
            WHERE u.id = (SELECT auth.uid()) AND u.rol = 'ADMIN'
        )
    )
    OR CURRENT_USER = 'service_role'
);

-- UPDATE: Permite actualizar si el usuario es creador, docente titular del curso, ayudante del curso o admin
CREATE POLICY "Permitir actualizar evaluaciones" 
ON public.tabla_evaluacion 
FOR UPDATE 
USING (
    (SELECT auth.uid()) IS NOT NULL AND (
        ref_gestor = (SELECT auth.uid())
        OR EXISTS (
            SELECT 1 FROM public.tabla_curso c
            WHERE c.id = tabla_evaluacion.ref_curso
              AND (
                  c.ref_docente = (SELECT auth.uid())
                  OR EXISTS (
                      SELECT 1 FROM public.tabla_gestor_curso gc
                      WHERE gc.ref_curso = c.id AND gc.ref_usuario = (SELECT auth.uid())
                  )
              )
        )
        OR EXISTS (
            SELECT 1 FROM public.tabla_usuario u
            WHERE u.id = (SELECT auth.uid()) AND u.rol = 'ADMIN'
        )
    )
    OR CURRENT_USER = 'service_role'
)
WITH CHECK (
    (SELECT auth.uid()) IS NOT NULL AND (
        ref_gestor = (SELECT auth.uid())
        OR EXISTS (
            SELECT 1 FROM public.tabla_curso c
            WHERE c.id = tabla_evaluacion.ref_curso
              AND (
                  c.ref_docente = (SELECT auth.uid())
                  OR EXISTS (
                      SELECT 1 FROM public.tabla_gestor_curso gc
                      WHERE gc.ref_curso = c.id AND gc.ref_usuario = (SELECT auth.uid())
                  )
              )
        )
        OR EXISTS (
            SELECT 1 FROM public.tabla_usuario u
            WHERE u.id = (SELECT auth.uid()) AND u.rol = 'ADMIN'
        )
    )
    OR CURRENT_USER = 'service_role'
);

-- DELETE: Permite eliminar si el usuario es creador, docente titular del curso o admin
CREATE POLICY "Permitir eliminar evaluaciones" 
ON public.tabla_evaluacion 
FOR DELETE 
USING (
    (SELECT auth.uid()) IS NOT NULL AND (
        ref_gestor = (SELECT auth.uid())
        OR EXISTS (
            SELECT 1 FROM public.tabla_curso c
            WHERE c.id = tabla_evaluacion.ref_curso
              AND (
                  c.ref_docente = (SELECT auth.uid())
                  OR EXISTS (
                      SELECT 1 FROM public.tabla_gestor_curso gc
                      WHERE gc.ref_curso = c.id AND gc.ref_usuario = (SELECT auth.uid())
                  )
              )
        )
        OR EXISTS (
            SELECT 1 FROM public.tabla_usuario u
            WHERE u.id = (SELECT auth.uid()) AND u.rol = 'ADMIN'
        )
    )
    OR CURRENT_USER = 'service_role'
);
