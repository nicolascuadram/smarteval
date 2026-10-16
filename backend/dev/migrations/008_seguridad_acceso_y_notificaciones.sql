-- =========================================================================
-- MIGRACIÓN 008: POLÍTICAS RLS PARA TABLA ACCESO Y TABLA NOTIFICACION
-- =========================================================================
-- Habilita y define el control de acceso a nivel de fila (RLS) para:
-- 1. tabla_acceso: Registro de escaneos y visitas a repositorios (historial).
-- 2. tabla_notificacion: Alertas y avisos para estudiantes registrados.

-- 1. POLÍTICAS PARA TABLA ACCESO
DROP POLICY IF EXISTS "Insercion de accesos" ON public.tabla_acceso;
DROP POLICY IF EXISTS "Lectura de accesos propios o del curso" ON public.tabla_acceso;

CREATE POLICY "Insercion de accesos"
ON public.tabla_acceso
FOR INSERT
WITH CHECK (
    -- Permite insertar accesos anónimos (ref_usuario IS NULL) o del usuario autenticado
    ref_usuario IS NULL OR ref_usuario = (SELECT auth.uid())
);

CREATE POLICY "Lectura de accesos propios o del curso"
ON public.tabla_acceso
FOR SELECT
USING (
    (SELECT auth.uid()) IS NOT NULL AND (
        -- El estudiante visualiza su propio historial
        ref_usuario = (SELECT auth.uid())
        -- El docente o gestor visualiza accesos a evaluaciones de su curso
        OR EXISTS (
            SELECT 1 
            FROM public.tabla_evaluacion e
            WHERE e.id = tabla_acceso.ref_evaluacion 
              AND (
                  e.ref_gestor = (SELECT auth.uid()) 
                  OR public.fn_puede_ver_gestores_curso(e.ref_curso, (SELECT auth.uid()))
              )
        )
        -- Administrador
        OR EXISTS (
            SELECT 1 
            FROM public.tabla_usuario 
            WHERE id = (SELECT auth.uid()) AND rol = 'ADMIN'
        )
    )
);

-- 2. POLÍTICAS PARA TABLA NOTIFICACION
DROP POLICY IF EXISTS "Lectura de notificaciones propias" ON public.tabla_notificacion;
DROP POLICY IF EXISTS "Actualizacion de notificaciones propias" ON public.tabla_notificacion;
DROP POLICY IF EXISTS "Eliminacion de notificaciones propias" ON public.tabla_notificacion;
DROP POLICY IF EXISTS "Insercion de notificaciones" ON public.tabla_notificacion;

CREATE POLICY "Lectura de notificaciones propias"
ON public.tabla_notificacion
FOR SELECT
USING (
    (SELECT auth.uid()) IS NOT NULL AND (
        ref_usuario = (SELECT auth.uid())
        OR EXISTS (
            SELECT 1 
            FROM public.tabla_evaluacion e
            WHERE e.id = tabla_notificacion.ref_evaluacion 
              AND (
                  e.ref_gestor = (SELECT auth.uid()) 
                  OR public.fn_es_titular_o_admin_curso(e.ref_curso, (SELECT auth.uid()))
              )
        )
        OR EXISTS (
            SELECT 1 
            FROM public.tabla_usuario 
            WHERE id = (SELECT auth.uid()) AND rol = 'ADMIN'
        )
    )
);

CREATE POLICY "Actualizacion de notificaciones propias"
ON public.tabla_notificacion
FOR UPDATE
USING (
    (SELECT auth.uid()) IS NOT NULL AND ref_usuario = (SELECT auth.uid())
)
WITH CHECK (
    (SELECT auth.uid()) IS NOT NULL AND ref_usuario = (SELECT auth.uid())
);

CREATE POLICY "Insercion de notificaciones"
ON public.tabla_notificacion
FOR INSERT
WITH CHECK (
    (SELECT auth.uid()) IS NOT NULL AND (
        EXISTS (
            SELECT 1 
            FROM public.tabla_evaluacion e
            WHERE e.id = tabla_notificacion.ref_evaluacion 
              AND (
                  e.ref_gestor = (SELECT auth.uid()) 
                  OR public.fn_es_titular_o_admin_curso(e.ref_curso, (SELECT auth.uid()))
              )
        )
        OR EXISTS (
            SELECT 1 
            FROM public.tabla_usuario 
            WHERE id = (SELECT auth.uid()) AND rol = 'ADMIN'
        )
    )
);

CREATE POLICY "Eliminacion de notificaciones propias"
ON public.tabla_notificacion
FOR DELETE
USING (
    (SELECT auth.uid()) IS NOT NULL AND (
        ref_usuario = (SELECT auth.uid())
        OR EXISTS (
            SELECT 1 
            FROM public.tabla_usuario 
            WHERE id = (SELECT auth.uid()) AND rol = 'ADMIN'
        )
    )
);
