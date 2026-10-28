-- =========================================================================
-- SMARTEVAL — REINICIO LIMPIO DE DATOS (DATA PURGE)
-- =========================================================================
-- Este script vacía atómicamente todos los datos de usuario, académicos,
-- archivos y registros de la plataforma, manteniendo el esquema DDL,
-- extensiones, funciones, disparadores y políticas de seguridad intactos.
-- =========================================================================

BEGIN;

-- 1. Vaciar todas las tablas del esquema público (SmartEval)
TRUNCATE TABLE 
    public.tabla_registro,
    public.tabla_vector,
    public.tabla_push_subscription,
    public.tabla_notificacion,
    public.tabla_suscripcion,
    public.tabla_acceso,
    public.tabla_descarga,
    public.tabla_nivel,
    public.tabla_criterio,
    public.tabla_rubrica,
    public.tabla_archivo,
    public.tabla_control_acceso,
    public.tabla_evaluacion,
    public.tabla_gestor_curso,
    public.tabla_curso,
    public.tabla_usuario
CASCADE;

-- 2. Restablecer configuración por defecto del sistema (Modelo LLM activo en tabla_configuracion_ia)
INSERT INTO public.tabla_configuracion_ia (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- 3. Vaciar todas las cuentas y sesiones de Supabase Auth
-- Al vaciar auth.users en CASCADA, PostgreSQL limpia automáticamente:
-- auth.identities, auth.sessions, auth.refresh_tokens, auth.mfa_*, etc.
TRUNCATE TABLE auth.users CASCADE;

-- 4. Vaciar los metadatos de archivos en Supabase Storage
TRUNCATE TABLE storage.objects CASCADE;

-- 5. Asegurar que el bucket 'material-evaluaciones' exista y tenga la configuración adecuada
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'material-evaluaciones',
    'material-evaluaciones',
    false, -- Privado (requiere URLs firmadas)
    52428800, -- 50MB
    ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'audio/mpeg', 'audio/mp3', 'video/mp4']
)
ON CONFLICT (id) DO UPDATE
SET 
    public = false,
    file_size_limit = 52428800,
    allowed_mime_types = ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'audio/mpeg', 'audio/mp3', 'video/mp4'];

COMMIT;
