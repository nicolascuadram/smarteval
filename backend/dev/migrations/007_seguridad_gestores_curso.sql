-- =========================================================================
-- MIGRACIÓN 007: CONTROL DE ACCESO Y SEGURIDAD EN GESTORES DE CURSO
-- =========================================================================
-- Restringe la administración de la tabla pivote tabla_gestor_curso.
-- Solo el docente titular del curso (ref_docente) o un Administrador
-- pueden asignar nuevos gestores (co-docentes / ayudantes) o revocarlos.
-- Los colaboradores y miembros del curso tienen permisos de lectura.
-- Utiliza funciones SECURITY DEFINER para evitar recursión infinita en RLS.

-- 0. Funciones Auxiliares con SECURITY DEFINER (evitan recursión infinita)
CREATE OR REPLACE FUNCTION public.fn_puede_ver_gestores_curso(p_curso_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT (
        p_user_id IS NOT NULL AND (
            -- Es el docente titular del curso
            EXISTS (
                SELECT 1 
                FROM public.tabla_curso 
                WHERE id = p_curso_id AND ref_docente = p_user_id
            )
            OR
            -- Es un co-docente o ayudante asignado al curso (bypass RLS por SECURITY DEFINER)
            EXISTS (
                SELECT 1 
                FROM public.tabla_gestor_curso 
                WHERE ref_curso = p_curso_id AND ref_usuario = p_user_id
            )
            OR
            -- Es Administrador del sistema
            EXISTS (
                SELECT 1 
                FROM public.tabla_usuario 
                WHERE id = p_user_id AND rol = 'ADMIN'
            )
        )
    );
$$;

CREATE OR REPLACE FUNCTION public.fn_es_titular_o_admin_curso(p_curso_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT (
        p_user_id IS NOT NULL AND (
            -- Solo el docente titular del curso
            EXISTS (
                SELECT 1 
                FROM public.tabla_curso 
                WHERE id = p_curso_id AND ref_docente = p_user_id
            )
            -- O Administrador
            OR EXISTS (
                SELECT 1 
                FROM public.tabla_usuario 
                WHERE id = p_user_id AND rol = 'ADMIN'
            )
        )
    );
$$;

DROP POLICY IF EXISTS "Permitir todo en tabla_gestor_curso" ON public.tabla_gestor_curso;
DROP POLICY IF EXISTS "Lectura de gestores de curso" ON public.tabla_gestor_curso;
DROP POLICY IF EXISTS "Solo titular o admin puede agregar gestores" ON public.tabla_gestor_curso;
DROP POLICY IF EXISTS "Solo titular o admin puede remover gestores" ON public.tabla_gestor_curso;

-- 1. Política de Lectura (SELECT)
CREATE POLICY "Lectura de gestores de curso"
ON public.tabla_gestor_curso
FOR SELECT
USING (
    (SELECT auth.uid()) IS NOT NULL AND (
        -- El usuario es el propio gestor asignado
        ref_usuario = (SELECT auth.uid())
        -- O es el titular del curso, un co-gestor, o un administrador
        OR public.fn_puede_ver_gestores_curso(ref_curso, (SELECT auth.uid()))
    )
);

-- 2. Política de Inserción (INSERT)
CREATE POLICY "Solo titular o admin puede agregar gestores"
ON public.tabla_gestor_curso
FOR INSERT
WITH CHECK (
    public.fn_es_titular_o_admin_curso(ref_curso, (SELECT auth.uid()))
);

-- 3. Política de Eliminación (DELETE)
CREATE POLICY "Solo titular o admin puede remover gestores"
ON public.tabla_gestor_curso
FOR DELETE
USING (
    public.fn_es_titular_o_admin_curso(ref_curso, (SELECT auth.uid()))
);
