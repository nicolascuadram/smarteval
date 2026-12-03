-- =========================================================================
-- POLÍTICAS RLS (Row Level Security) PARA SMARTEVAL
-- =========================================================================

-- =========================================================================
-- FUNCIONES AUXILIARES DE ROLES (SECURITY DEFINER SIN RECURSIÓN)
-- =========================================================================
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

-- 1. Tabla Usuario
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

-- 2. Tabla Curso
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
    OR public.fn_es_admin((SELECT auth.uid()))
    OR CURRENT_USER = 'service_role'
)
WITH CHECK (
    ref_docente = (SELECT auth.uid())
    OR public.fn_es_admin((SELECT auth.uid()))
    OR CURRENT_USER = 'service_role'
);

CREATE POLICY "Permitir eliminar cursos"
ON public.tabla_curso
FOR DELETE
TO authenticated
USING (
    ref_docente = (SELECT auth.uid())
    OR public.fn_es_admin((SELECT auth.uid()))
    OR CURRENT_USER = 'service_role'
);

-- 3. Tabla Gestor Curso
ALTER TABLE public.tabla_gestor_curso ENABLE ROW LEVEL SECURITY;

-- =========================================================================
-- FUNCIONES AUXILIARES DE AUTORIZACIÓN (SECURITY DEFINER)
-- =========================================================================
-- Se definen antes de cualquier política RLS para evitar errores de forward-reference
CREATE OR REPLACE FUNCTION public.fn_puede_ver_gestores_curso(p_curso_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT (
        p_user_id IS NOT NULL AND (
            -- 1. Es el docente titular del curso
            EXISTS (
                SELECT 1 
                FROM public.tabla_curso 
                WHERE id = p_curso_id AND ref_docente = p_user_id
            )
            OR
            -- 2. Es un co-docente o ayudante asignado al curso (bypass RLS por SECURITY DEFINER)
            EXISTS (
                SELECT 1 
                FROM public.tabla_gestor_curso 
                WHERE ref_curso = p_curso_id AND ref_usuario = p_user_id
            )
            OR
            -- 3. Es Administrador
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
SET search_path = public, pg_temp
AS $$
    SELECT (
        p_user_id IS NOT NULL AND (
            -- Docente titular del curso
            EXISTS (
                SELECT 1 
                FROM public.tabla_curso 
                WHERE id = p_curso_id AND ref_docente = p_user_id
            )
            OR
            -- Administrador del sistema
            EXISTS (
                SELECT 1 
                FROM public.tabla_usuario 
                WHERE id = p_user_id AND rol = 'ADMIN'
            )
        )
    );
$$;

CREATE OR REPLACE FUNCTION public.fn_puede_gestionar_evaluacion(p_eval_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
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

DROP POLICY IF EXISTS "Permitir todo en tabla_gestor_curso" ON public.tabla_gestor_curso;
DROP POLICY IF EXISTS "Lectura de gestores de curso" ON public.tabla_gestor_curso;
DROP POLICY IF EXISTS "Solo titular o admin puede agregar gestores" ON public.tabla_gestor_curso;
DROP POLICY IF EXISTS "Solo titular o admin puede remover gestores" ON public.tabla_gestor_curso;

CREATE POLICY "Lectura de gestores de curso"
ON public.tabla_gestor_curso
FOR SELECT
USING (
    (SELECT auth.uid()) IS NOT NULL AND (
        ref_usuario = (SELECT auth.uid())
        OR public.fn_puede_ver_gestores_curso(ref_curso, (SELECT auth.uid()))
    )
);

CREATE POLICY "Solo titular o admin puede agregar gestores"
ON public.tabla_gestor_curso
FOR INSERT
WITH CHECK (
    public.fn_es_titular_o_admin_curso(ref_curso, (SELECT auth.uid()))
);

CREATE POLICY "Solo titular o admin puede remover gestores"
ON public.tabla_gestor_curso
FOR DELETE
USING (
    public.fn_es_titular_o_admin_curso(ref_curso, (SELECT auth.uid()))
);

-- 4. Tabla Evaluación
ALTER TABLE public.tabla_evaluacion ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir lectura de evaluaciones a todos" ON public.tabla_evaluacion;
DROP POLICY IF EXISTS "Permitir lectura de evaluaciones publicas o gestionadas" ON public.tabla_evaluacion;
DROP POLICY IF EXISTS "Permitir crear evaluaciones" ON public.tabla_evaluacion;
DROP POLICY IF EXISTS "Permitir actualizar evaluaciones" ON public.tabla_evaluacion;
DROP POLICY IF EXISTS "Permitir eliminar evaluaciones" ON public.tabla_evaluacion;

-- SELECT: visible públicamente si es VISIBLE; o si el usuario autenticado es creador, docente titular, ayudante o admin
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

-- 5. Tabla Archivo
ALTER TABLE public.tabla_archivo ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir lectura de archivos" ON public.tabla_archivo;
DROP POLICY IF EXISTS "Permitir lectura de archivos disponibles o gestionados" ON public.tabla_archivo;
DROP POLICY IF EXISTS "Permitir insertar archivos" ON public.tabla_archivo;
DROP POLICY IF EXISTS "Permitir actualizar archivos" ON public.tabla_archivo;
DROP POLICY IF EXISTS "Permitir eliminar archivos" ON public.tabla_archivo;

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

-- 6. Bucket Storage material-evaluaciones
INSERT INTO storage.buckets (id, name, public)
VALUES ('material-evaluaciones', 'material-evaluaciones', false)
ON CONFLICT (id) DO NOTHING;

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

-- 7. Tabla Acceso
ALTER TABLE public.tabla_acceso ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Insercion de accesos" ON public.tabla_acceso;
DROP POLICY IF EXISTS "Lectura de accesos propios o del curso" ON public.tabla_acceso;

CREATE POLICY "Insercion de accesos"
ON public.tabla_acceso
FOR INSERT
WITH CHECK (
    ref_usuario IS NULL OR ref_usuario = (SELECT auth.uid())
);

CREATE POLICY "Lectura de accesos propios o del curso"
ON public.tabla_acceso
FOR SELECT
USING (
    (SELECT auth.uid()) IS NOT NULL AND (
        ref_usuario = (SELECT auth.uid())
        OR EXISTS (
            SELECT 1 
            FROM public.tabla_evaluacion e
            WHERE e.id = tabla_acceso.ref_evaluacion 
              AND (
                  e.ref_gestor = (SELECT auth.uid()) 
                  OR public.fn_puede_ver_gestores_curso(e.ref_curso, (SELECT auth.uid()))
              )
        )
        OR EXISTS (
            SELECT 1 
            FROM public.tabla_usuario 
            WHERE id = (SELECT auth.uid()) AND rol = 'ADMIN'
        )
    )
);

-- 8. Tabla Notificación
ALTER TABLE public.tabla_notificacion ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de notificaciones propias" ON public.tabla_notificacion;
DROP POLICY IF EXISTS "Actualizacion de notificaciones propias" ON public.tabla_notificacion;
DROP POLICY IF EXISTS "Insercion de notificaciones" ON public.tabla_notificacion;
DROP POLICY IF EXISTS "Insercion de notificaciones segura" ON public.tabla_notificacion;
DROP POLICY IF EXISTS "Eliminacion de notificaciones propias" ON public.tabla_notificacion;

CREATE POLICY "Lectura de notificaciones propias"
ON public.tabla_notificacion
FOR SELECT
USING (
    (SELECT auth.uid()) IS NOT NULL AND (
        ref_usuario = (SELECT auth.uid())
        OR CURRENT_USER = 'service_role'
        OR EXISTS (
            SELECT 1 FROM public.tabla_usuario 
            WHERE id = (SELECT auth.uid()) AND rol = 'ADMIN'
        )
    )
);

CREATE POLICY "Actualizacion de notificaciones propias"
ON public.tabla_notificacion
FOR UPDATE
USING (
    ((SELECT auth.uid()) IS NOT NULL AND ref_usuario = (SELECT auth.uid()))
    OR CURRENT_USER = 'service_role'
)
WITH CHECK (
    ((SELECT auth.uid()) IS NOT NULL AND ref_usuario = (SELECT auth.uid()))
    OR CURRENT_USER = 'service_role'
);

CREATE POLICY "Insercion de notificaciones segura"
ON public.tabla_notificacion
FOR INSERT
WITH CHECK (
    CURRENT_USER = 'service_role'
    OR (
        (SELECT auth.uid()) IS NOT NULL AND EXISTS (
            SELECT 1 FROM public.tabla_usuario 
            WHERE id = (SELECT auth.uid()) AND rol IN ('DOCENTE', 'ADMIN')
        )
    )
);

CREATE POLICY "Eliminacion de notificaciones propias"
ON public.tabla_notificacion
FOR DELETE
USING (
    (SELECT auth.uid()) IS NOT NULL AND (
        ref_usuario = (SELECT auth.uid())
        OR CURRENT_USER = 'service_role'
        OR EXISTS (
            SELECT 1 FROM public.tabla_usuario 
            WHERE id = (SELECT auth.uid()) AND rol = 'ADMIN'
        )
    )
);

-- Tabla Push Subscription
ALTER TABLE public.tabla_push_subscription ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Gestion de suscripciones push propias" ON public.tabla_push_subscription;
CREATE POLICY "Gestion de suscripciones push propias"
ON public.tabla_push_subscription
FOR ALL
USING (
    ((SELECT auth.uid()) IS NOT NULL AND ref_usuario = (SELECT auth.uid()))
    OR CURRENT_USER = 'service_role'
    OR EXISTS (
        SELECT 1 FROM public.tabla_usuario 
        WHERE id = (SELECT auth.uid()) AND rol = 'ADMIN'
    )
)
WITH CHECK (
    ((SELECT auth.uid()) IS NOT NULL AND ref_usuario = (SELECT auth.uid()))
    OR CURRENT_USER = 'service_role'
    OR EXISTS (
        SELECT 1 FROM public.tabla_usuario 
        WHERE id = (SELECT auth.uid()) AND rol = 'ADMIN'
    )
);

-- Tabla Suscripción
ALTER TABLE public.tabla_suscripcion ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de suscripciones" ON public.tabla_suscripcion;
DROP POLICY IF EXISTS "Auto-suscripcion de estudiantes" ON public.tabla_suscripcion;
DROP POLICY IF EXISTS "Desuscripcion de estudiantes" ON public.tabla_suscripcion;

CREATE POLICY "Lectura de suscripciones"
ON public.tabla_suscripcion
FOR SELECT
USING (
    (SELECT auth.uid()) IS NOT NULL AND (
        ref_usuario = (SELECT auth.uid())
        OR CURRENT_USER = 'service_role'
        OR EXISTS (
            SELECT 1 FROM public.tabla_evaluacion e
            WHERE e.id = tabla_suscripcion.ref_evaluacion 
              AND (
                  e.ref_gestor = (SELECT auth.uid()) 
                  OR public.fn_puede_ver_gestores_curso(e.ref_curso, (SELECT auth.uid()))
              )
        )
        OR EXISTS (
            SELECT 1 FROM public.tabla_usuario 
            WHERE id = (SELECT auth.uid()) AND rol = 'ADMIN'
        )
    )
);

CREATE POLICY "Auto-suscripcion de estudiantes"
ON public.tabla_suscripcion
FOR INSERT
WITH CHECK (
    ((SELECT auth.uid()) IS NOT NULL AND ref_usuario = (SELECT auth.uid()))
    OR CURRENT_USER = 'service_role'
);

CREATE POLICY "Desuscripcion de estudiantes"
ON public.tabla_suscripcion
FOR DELETE
USING (
    ((SELECT auth.uid()) IS NOT NULL AND ref_usuario = (SELECT auth.uid()))
    OR CURRENT_USER = 'service_role'
);

-- =========================================================================
-- 9. TABLA CONTROL DE ACCESO (A NIVEL DE CURSO)
-- =========================================================================
ALTER TABLE public.tabla_control_acceso ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de control de acceso de curso" ON public.tabla_control_acceso;
DROP POLICY IF EXISTS "Solo titular o admin puede agregar estudiantes a control de acceso" ON public.tabla_control_acceso;
DROP POLICY IF EXISTS "Solo titular o admin puede remover estudiantes de control de acceso" ON public.tabla_control_acceso;
DROP POLICY IF EXISTS "Solo titular o admin puede actualizar control de acceso" ON public.tabla_control_acceso;

CREATE POLICY "Lectura de control de acceso de curso"
ON public.tabla_control_acceso
FOR SELECT
USING (
    (SELECT auth.uid()) IS NOT NULL AND (
        -- El docente titular, co-docentes o ayudantes del curso pueden ver la lista
        public.fn_puede_ver_gestores_curso(ref_curso, (SELECT auth.uid()))
        -- El estudiante puede verificar si su propio correo figura en la lista
        OR EXISTS (
            SELECT 1 FROM public.tabla_usuario u
            WHERE u.id = (SELECT auth.uid()) 
              AND LOWER(TRIM(u.correo)) = LOWER(TRIM(tabla_control_acceso.correo_autorizado))
        )
        -- Administrador
        OR EXISTS (
            SELECT 1 FROM public.tabla_usuario 
            WHERE id = (SELECT auth.uid()) AND rol = 'ADMIN'
        )
    )
);

CREATE POLICY "Solo titular o admin puede agregar estudiantes a control de acceso"
ON public.tabla_control_acceso
FOR INSERT
WITH CHECK (
    public.fn_es_titular_o_admin_curso(ref_curso, (SELECT auth.uid()))
);

CREATE POLICY "Solo titular o admin puede remover estudiantes de control de acceso"
ON public.tabla_control_acceso
FOR DELETE
USING (
    public.fn_es_titular_o_admin_curso(ref_curso, (SELECT auth.uid()))
);

CREATE POLICY "Solo titular o admin puede actualizar control de acceso"
ON public.tabla_control_acceso
FOR UPDATE
USING (
    public.fn_es_titular_o_admin_curso(ref_curso, (SELECT auth.uid()))
)
WITH CHECK (
    public.fn_es_titular_o_admin_curso(ref_curso, (SELECT auth.uid()))
);

-- =========================================================================
-- 10. TABLA CONFIGURACIÓN IA
-- =========================================================================
ALTER TABLE public.tabla_configuracion_ia ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS admin_manage_config_ia ON public.tabla_configuracion_ia;
CREATE POLICY admin_manage_config_ia ON public.tabla_configuracion_ia
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.tabla_usuario
            WHERE tabla_usuario.id = (SELECT auth.uid()) AND tabla_usuario.rol = 'ADMIN'
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.tabla_usuario
            WHERE tabla_usuario.id = (SELECT auth.uid()) AND tabla_usuario.rol = 'ADMIN'
        )
    );

-- =========================================================================
-- 11. TABLA DOCENTE AUTORIZADO (LISTA BLANCA INSTITUCIONAL)
-- =========================================================================
ALTER TABLE public.tabla_docente_autorizado ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin gestiona docentes autorizados" ON public.tabla_docente_autorizado;
CREATE POLICY "Admin gestiona docentes autorizados"
ON public.tabla_docente_autorizado
FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.tabla_usuario
        WHERE tabla_usuario.id = (SELECT auth.uid()) AND tabla_usuario.rol = 'ADMIN'
    ) OR CURRENT_USER = 'service_role'
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.tabla_usuario
        WHERE tabla_usuario.id = (SELECT auth.uid()) AND tabla_usuario.rol = 'ADMIN'
    ) OR CURRENT_USER = 'service_role'
);

-- =========================================================================
-- 12. TABLA DE VECTORES (FRAGMENTOS RAG / PGVECTOR)
-- =========================================================================
ALTER TABLE public.tabla_vector ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de vectores autorizada" ON public.tabla_vector;
DROP POLICY IF EXISTS "Gestion de vectores por servicio o admin" ON public.tabla_vector;

CREATE POLICY "Lectura de vectores autorizada"
ON public.tabla_vector
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.tabla_archivo a
        WHERE a.id = tabla_vector.ref_archivo
          AND (
              a.ref_gestor = (SELECT auth.uid())
              OR public.fn_puede_gestionar_evaluacion(a.ref_evaluacion, (SELECT auth.uid()))
              OR public.fn_puede_estudiante_acceder_evaluacion(
                  a.ref_evaluacion,
                  (SELECT correo FROM public.tabla_usuario WHERE id = (SELECT auth.uid()))
              )
          )
    )
    OR EXISTS (
        SELECT 1 FROM public.tabla_usuario u
        WHERE u.id = (SELECT auth.uid()) AND u.rol = 'ADMIN'
    )
    OR CURRENT_USER = 'service_role'
);

CREATE POLICY "Gestion de vectores por servicio o admin"
ON public.tabla_vector
FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.tabla_usuario u
        WHERE u.id = (SELECT auth.uid()) AND u.rol = 'ADMIN'
    )
    OR CURRENT_USER = 'service_role'
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.tabla_usuario u
        WHERE u.id = (SELECT auth.uid()) AND u.rol = 'ADMIN'
    )
    OR CURRENT_USER = 'service_role'
);

-- =========================================================================
-- 13. TABLA CONFIGURACIÓN DEL MODELO DE IA
-- =========================================================================
ALTER TABLE public.tabla_configuracion ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de configuracion para autenticados" ON public.tabla_configuracion;
DROP POLICY IF EXISTS "Admin gestiona configuracion" ON public.tabla_configuracion;

CREATE POLICY "Lectura de configuracion para autenticados"
ON public.tabla_configuracion
FOR SELECT
TO authenticated
USING (
    (SELECT auth.uid()) IS NOT NULL
    OR CURRENT_USER = 'service_role'
);

CREATE POLICY "Admin gestiona configuracion"
ON public.tabla_configuracion
FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.tabla_usuario
        WHERE tabla_usuario.id = (SELECT auth.uid()) AND tabla_usuario.rol = 'ADMIN'
    )
    OR CURRENT_USER = 'service_role'
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.tabla_usuario
        WHERE tabla_usuario.id = (SELECT auth.uid()) AND tabla_usuario.rol = 'ADMIN'
    )
    OR CURRENT_USER = 'service_role'
);

-- =========================================================================
-- 14. TABLA REGISTRO (AUDITORÍA Y LOGS DE CONTENEDORES)
-- =========================================================================
ALTER TABLE public.tabla_registro ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin lectura de registros" ON public.tabla_registro;
DROP POLICY IF EXISTS "Admin o servicio inserta registros" ON public.tabla_registro;

CREATE POLICY "Admin lectura de registros"
ON public.tabla_registro
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.tabla_usuario
        WHERE tabla_usuario.id = (SELECT auth.uid()) AND tabla_usuario.rol = 'ADMIN'
    )
    OR CURRENT_USER = 'service_role'
);

CREATE POLICY "Admin o servicio inserta registros"
ON public.tabla_registro
FOR INSERT
TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.tabla_usuario
        WHERE tabla_usuario.id = (SELECT auth.uid()) AND tabla_usuario.rol = 'ADMIN'
    )
    OR CURRENT_USER = 'service_role'
);

-- =========================================================================
-- 15. TABLA DE CONTROL DE MIGRACIONES (_schema_migrations)
-- =========================================================================
ALTER TABLE public._schema_migrations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public._schema_migrations FROM anon, authenticated;






