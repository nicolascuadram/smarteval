-- =========================================================================
-- MIGRACIÓN 010: SISTEMA DE NOTIFICACIONES, PUSH SUBSCRIPTIONS Y RLS BLINDADO
-- =========================================================================
-- Esta migración:
-- 1. Flexibiliza tabla_notificacion permitiendo que ref_evaluacion sea NULLable,
--    y añade ref_curso, ref_emisor, tipo_evento, url_destino y metadata.
-- 2. Crea la tabla tabla_push_subscription para almacenar endpoints Web Push PWA.
-- 3. Habilita RLS en tabla_suscripcion y tabla_push_subscription.
-- 4. Unifica y blinda las políticas RLS para evitar regresiones en accesos
--    anónimos (invitados en tabla_acceso/tabla_evaluacion) e inyectores externos.
-- =========================================================================

-- 1. ACTUALIZACIÓN ESTRUCTURAL DE TABLA NOTIFICACION
ALTER TABLE public.tabla_notificacion 
    ALTER COLUMN ref_evaluacion DROP NOT NULL;

ALTER TABLE public.tabla_notificacion 
    ADD COLUMN IF NOT EXISTS ref_curso UUID REFERENCES public.tabla_curso(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS ref_emisor UUID REFERENCES public.tabla_usuario(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS tipo_evento VARCHAR(50) NOT NULL DEFAULT 'AVISO_DOCENTE',
    ADD COLUMN IF NOT EXISTS url_destino TEXT NOT NULL DEFAULT '/',
    ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Índices de alta concurrencia para tabla_notificacion
CREATE INDEX IF NOT EXISTS idx_notif_ref_curso 
    ON public.tabla_notificacion(ref_curso);

CREATE INDEX IF NOT EXISTS idx_notif_usuario_no_leidas 
    ON public.tabla_notificacion(ref_usuario) 
    WHERE leido = FALSE;

CREATE INDEX IF NOT EXISTS idx_notif_usuario_cronologico 
    ON public.tabla_notificacion(ref_usuario, created_at DESC);


-- 2. TABLA PUSH SUBSCRIPTION
CREATE TABLE IF NOT EXISTS public.tabla_push_subscription (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ref_usuario UUID NOT NULL REFERENCES public.tabla_usuario(id) ON DELETE CASCADE,
    endpoint TEXT NOT NULL UNIQUE,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    user_agent TEXT,
    last_used_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

COMMENT ON TABLE public.tabla_push_subscription IS 'Endpoints criptográficos de Web Push PWA registrados por dispositivo y usuario.';

CREATE INDEX IF NOT EXISTS idx_push_sub_usuario 
    ON public.tabla_push_subscription(ref_usuario);


-- 3. POLÍTICAS RLS BLINDADAS: TABLA NOTIFICACION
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


-- 4. POLÍTICAS RLS BLINDADAS: TABLA PUSH SUBSCRIPTION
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


-- 5. POLÍTICAS RLS BLINDADAS: TABLA SUSCRIPCION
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
