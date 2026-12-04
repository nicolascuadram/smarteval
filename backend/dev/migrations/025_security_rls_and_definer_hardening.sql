-- =========================================================================
-- MIGRACIÓN 025: HARDENING DE SEGURIDAD RLS Y FUNCIONES SECURITY DEFINER
-- =========================================================================
-- Resuelve hallazgos SEC-04 y SEC-05:
-- 1. Fija SET search_path = public, pg_temp en las 8 funciones SECURITY DEFINER existentes.
-- 2. Crea helpers SECURITY DEFINER (fn_rol_usuario, fn_es_admin, fn_es_gestor_o_docente)
--    para consultar roles/permisos sin provocar recursión infinita en políticas RLS.
-- 3. Reemplaza políticas RLS permisivas (USING (true) / WITH CHECK (true)) en
--    tabla_usuario, tabla_curso, tabla_archivo (incluyendo guarda INV-FILE-01) y
--    storage.objects (bucket material-evaluaciones).
-- =========================================================================

-- 1. Fijar search_path seguro en las 8 funciones SECURITY DEFINER existentes
ALTER FUNCTION public.handle_user_deleted() SET search_path = public, pg_temp;
ALTER FUNCTION public.handle_tabla_usuario_deleted() SET search_path = public, pg_temp;
ALTER FUNCTION public.fn_es_curso_publico(UUID) SET search_path = public, pg_temp;
ALTER FUNCTION public.fn_puede_estudiante_acceder_curso(UUID, TEXT) SET search_path = public, pg_temp;
ALTER FUNCTION public.fn_puede_estudiante_acceder_evaluacion(UUID, TEXT) SET search_path = public, pg_temp;
ALTER FUNCTION public.fn_puede_ver_gestores_curso(UUID, UUID) SET search_path = public, pg_temp;
ALTER FUNCTION public.fn_es_titular_o_admin_curso(UUID, UUID) SET search_path = public, pg_temp;
ALTER FUNCTION public.fn_puede_gestionar_evaluacion(UUID, UUID) SET search_path = public, pg_temp;

-- 2. Nuevas funciones auxiliares SECURITY DEFINER sin recursión RLS
CREATE OR REPLACE FUNCTION public.fn_rol_usuario(p_user_id UUID)
RETURNS public.rol_usuario
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT rol
    FROM public.tabla_usuario
    WHERE id = p_user_id
    LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.fn_es_admin(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT (
        p_user_id IS NOT NULL
        AND EXISTS (
            SELECT 1
            FROM public.tabla_usuario
            WHERE id = p_user_id AND rol = 'ADMIN'::public.rol_usuario
        )
    );
$$;

CREATE OR REPLACE FUNCTION public.fn_es_gestor_o_docente(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT (
        p_user_id IS NOT NULL AND (
            EXISTS (
                SELECT 1
                FROM public.tabla_usuario
                WHERE id = p_user_id
                  AND rol IN ('ADMIN'::public.rol_usuario, 'DOCENTE'::public.rol_usuario)
            )
            OR EXISTS (
                SELECT 1
                FROM public.tabla_gestor_curso
                WHERE ref_usuario = p_user_id
            )
            OR EXISTS (
                SELECT 1
                FROM public.tabla_curso
                WHERE ref_docente = p_user_id
            )
        )
    );
$$;

-- 3. Endurecimiento RLS en public.tabla_usuario
ALTER TABLE public.tabla_usuario ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir lectura de perfiles a todos" ON public.tabla_usuario;
DROP POLICY IF EXISTS "Permitir insertar perfil" ON public.tabla_usuario;
DROP POLICY IF EXISTS "Permitir actualizar perfil" ON public.tabla_usuario;
DROP POLICY IF EXISTS "Permitir eliminar perfil" ON public.tabla_usuario;

CREATE POLICY "Permitir lectura de perfiles a todos"
ON public.tabla_usuario
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Permitir insertar perfil"
ON public.tabla_usuario
FOR INSERT
WITH CHECK (
    (id = (SELECT auth.uid()) AND rol = 'ESTUDIANTE'::public.rol_usuario)
    OR public.fn_es_admin((SELECT auth.uid()))
    OR CURRENT_USER = 'service_role'
);

CREATE POLICY "Permitir actualizar perfil"
ON public.tabla_usuario
FOR UPDATE
TO authenticated
USING (
    id = (SELECT auth.uid())
    OR public.fn_es_admin((SELECT auth.uid()))
    OR CURRENT_USER = 'service_role'
)
WITH CHECK (
    (id = (SELECT auth.uid()) AND rol = public.fn_rol_usuario(id))
    OR public.fn_es_admin((SELECT auth.uid()))
    OR CURRENT_USER = 'service_role'
);

CREATE POLICY "Permitir eliminar perfil"
ON public.tabla_usuario
FOR DELETE
TO authenticated
USING (
    public.fn_es_admin((SELECT auth.uid()))
    OR CURRENT_USER = 'service_role'
);

-- 4. Endurecimiento RLS en public.tabla_curso
ALTER TABLE public.tabla_curso ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir lectura de cursos a todos" ON public.tabla_curso;
DROP POLICY IF EXISTS "Permitir crear cursos" ON public.tabla_curso;
DROP POLICY IF EXISTS "Permitir actualizar cursos" ON public.tabla_curso;
DROP POLICY IF EXISTS "Permitir eliminar cursos" ON public.tabla_curso;

CREATE POLICY "Permitir lectura de cursos a todos"
ON public.tabla_curso
FOR SELECT
USING (true);

CREATE POLICY "Permitir crear cursos"
ON public.tabla_curso
FOR INSERT
TO authenticated
WITH CHECK (
    (
        ref_docente = (SELECT auth.uid())
        AND public.fn_rol_usuario((SELECT auth.uid())) IN ('DOCENTE'::public.rol_usuario, 'ADMIN'::public.rol_usuario)
    )
    OR public.fn_es_admin((SELECT auth.uid()))
    OR CURRENT_USER = 'service_role'
);

CREATE POLICY "Permitir actualizar cursos"
ON public.tabla_curso
FOR UPDATE
TO authenticated
USING (
    ref_docente = (SELECT auth.uid())
    OR public.fn_es_titular_o_admin_curso(id, (SELECT auth.uid()))
    OR CURRENT_USER = 'service_role'
)
WITH CHECK (
    ref_docente = (SELECT auth.uid())
    OR public.fn_es_titular_o_admin_curso(id, (SELECT auth.uid()))
    OR CURRENT_USER = 'service_role'
);

CREATE POLICY "Permitir eliminar cursos"
ON public.tabla_curso
FOR DELETE
TO authenticated
USING (
    ref_docente = (SELECT auth.uid())
    OR public.fn_es_titular_o_admin_curso(id, (SELECT auth.uid()))
    OR CURRENT_USER = 'service_role'
);

-- 5. Endurecimiento RLS en public.tabla_archivo (con guarda INV-FILE-01)
ALTER TABLE public.tabla_archivo ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir insertar archivos" ON public.tabla_archivo;
DROP POLICY IF EXISTS "Permitir actualizar archivos" ON public.tabla_archivo;
DROP POLICY IF EXISTS "Permitir eliminar archivos" ON public.tabla_archivo;

CREATE POLICY "Permitir insertar archivos"
ON public.tabla_archivo
FOR INSERT
TO authenticated
WITH CHECK (
    (
        public.fn_puede_gestionar_evaluacion(ref_evaluacion, (SELECT auth.uid()))
        OR public.fn_es_admin((SELECT auth.uid()))
        OR CURRENT_USER = 'service_role'
    )
    AND (
        estado_visibilidad != 'VISIBLE'::public.estado_visibilidad_archivo
        OR EXISTS (
            SELECT 1
            FROM public.tabla_evaluacion e
            WHERE e.id = ref_evaluacion
              AND e.estado = 'VISIBLE'::public.estado_evaluacion
        )
    )
);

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
    (
        public.fn_puede_gestionar_evaluacion(ref_evaluacion, (SELECT auth.uid()))
        OR public.fn_es_admin((SELECT auth.uid()))
        OR CURRENT_USER = 'service_role'
    )
    AND (
        estado_visibilidad != 'VISIBLE'::public.estado_visibilidad_archivo
        OR EXISTS (
            SELECT 1
            FROM public.tabla_evaluacion e
            WHERE e.id = ref_evaluacion
              AND e.estado = 'VISIBLE'::public.estado_evaluacion
        )
    )
);

CREATE POLICY "Permitir eliminar archivos"
ON public.tabla_archivo
FOR DELETE
TO authenticated
USING (
    public.fn_puede_gestionar_evaluacion(ref_evaluacion, (SELECT auth.uid()))
    OR public.fn_es_admin((SELECT auth.uid()))
    OR CURRENT_USER = 'service_role'
);

-- 6. Endurecimiento RLS en storage.objects para bucket material-evaluaciones
DROP POLICY IF EXISTS "Acceso a material-evaluaciones" ON storage.objects;
DROP POLICY IF EXISTS "Permitir subida a usuarios autenticados" ON storage.objects;
DROP POLICY IF EXISTS "Permitir lectura a usuarios autenticados" ON storage.objects;
DROP POLICY IF EXISTS "Permitir eliminacion a usuarios autenticados" ON storage.objects;
DROP POLICY IF EXISTS "Permitir actualizacion a usuarios autenticados" ON storage.objects;

CREATE POLICY "Permitir lectura a usuarios autenticados"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'material-evaluaciones');

CREATE POLICY "Permitir subida a usuarios autenticados"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'material-evaluaciones'
    AND (
        public.fn_es_gestor_o_docente((SELECT auth.uid()))
        OR CURRENT_USER = 'service_role'
    )
);

CREATE POLICY "Permitir actualizacion a usuarios autenticados"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
    bucket_id = 'material-evaluaciones'
    AND (
        public.fn_es_gestor_o_docente((SELECT auth.uid()))
        OR CURRENT_USER = 'service_role'
    )
)
WITH CHECK (
    bucket_id = 'material-evaluaciones'
    AND (
        public.fn_es_gestor_o_docente((SELECT auth.uid()))
        OR CURRENT_USER = 'service_role'
    )
);

CREATE POLICY "Permitir eliminacion a usuarios autenticados"
ON storage.objects
FOR DELETE
TO authenticated
USING (
    bucket_id = 'material-evaluaciones'
    AND (
        public.fn_es_gestor_o_docente((SELECT auth.uid()))
        OR CURRENT_USER = 'service_role'
    )
);

-- Registrar migración
INSERT INTO public._schema_migrations (version)
VALUES ('025_security_rls_and_definer_hardening.sql')
ON CONFLICT (version) DO NOTHING;
