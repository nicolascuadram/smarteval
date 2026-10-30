-- =========================================================================
-- MIGRACIÓN 017: TABLA DOCENTE AUTORIZADO (LISTA BLANCA INSTITUCIONAL)
-- =========================================================================

-- 1. Tabla de correos docentes autorizados por la administración
CREATE TABLE IF NOT EXISTS public.tabla_docente_autorizado (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    correo VARCHAR(255) NOT NULL UNIQUE,
    nombre VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    ref_autorizado_por UUID REFERENCES public.tabla_usuario(id) ON DELETE SET NULL,

    CONSTRAINT chk_correo_docente_utalca CHECK (correo LIKE '%@utalca.cl')
);

COMMENT ON TABLE public.tabla_docente_autorizado IS 'Lista blanca de correos institucionales (@utalca.cl) autorizados por el administrador para autorregistrarse como docentes.';

-- Índice para optimizar búsquedas insensibles a mayúsculas
CREATE INDEX IF NOT EXISTS idx_docente_autorizado_correo 
ON public.tabla_docente_autorizado(LOWER(correo));

-- 2. Habilitar RLS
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

-- 3. Función RPC segura para verificar si un correo está habilitado para autorregistrarse como docente
CREATE OR REPLACE FUNCTION public.fn_es_docente_autorizado(p_correo TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.tabla_docente_autorizado 
        WHERE LOWER(TRIM(correo)) = LOWER(TRIM(p_correo))
    ) OR EXISTS (
        SELECT 1 FROM public.tabla_usuario 
        WHERE LOWER(TRIM(correo)) = LOWER(TRIM(p_correo)) AND rol IN ('DOCENTE', 'ADMIN')
    );
END;
$$;

COMMENT ON FUNCTION public.fn_es_docente_autorizado(TEXT) IS 
'Verifica si un correo institucional se encuentra pre-autorizado en la lista blanca de docentes o si ya posee rol DOCENTE/ADMIN.';

GRANT EXECUTE ON FUNCTION public.fn_es_docente_autorizado(TEXT) TO anon, authenticated, service_role;

-- 4. Actualizar trigger handle_new_user() para hacer cumplir la lista blanca
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER 
SECURITY DEFINER
AS $$
DECLARE
    default_rol public.rol_usuario;
    user_nombre_completo VARCHAR(255);
BEGIN
    user_nombre_completo := COALESCE(
        NULLIF(TRIM(new.raw_user_meta_data->>'nombre_completo'), ''),
        NULLIF(TRIM(new.raw_user_meta_data->>'full_name'), ''),
        NULLIF(TRIM(new.raw_user_meta_data->>'name'), ''),
        split_part(new.email, '@', 1)
    );

    -- Determinar rol inicial con validación estricta de lista blanca docente:
    IF new.raw_user_meta_data->>'rol' = 'ADMIN' OR EXISTS (
        SELECT 1 FROM public.tabla_usuario WHERE LOWER(correo) = LOWER(new.email) AND rol = 'ADMIN'
    ) THEN
        default_rol := 'ADMIN'::public.rol_usuario;
    ELSIF new.email ILIKE '%@utalca.cl' THEN
        -- El correo @utalca.cl debe existir en la lista blanca de docentes autorizados o estar ya registrado como DOCENTE
        IF NOT EXISTS (
            SELECT 1 FROM public.tabla_docente_autorizado WHERE LOWER(correo) = LOWER(new.email)
        ) AND NOT EXISTS (
            SELECT 1 FROM public.tabla_usuario WHERE LOWER(correo) = LOWER(new.email) AND rol = 'DOCENTE'
        ) THEN
            RAISE EXCEPTION 'El correo institucional % no se encuentra autorizado por la administración para registrarse como docente.', new.email;
        END IF;
        default_rol := 'DOCENTE'::public.rol_usuario;
    ELSIF new.email ILIKE '%@alumnos.utalca.cl' THEN
        default_rol := 'ESTUDIANTE'::public.rol_usuario;
    ELSE
        default_rol := 'ESTUDIANTE'::public.rol_usuario;
    END IF;

    INSERT INTO public.tabla_usuario (id, nombre_completo, correo, rol)
    VALUES (
        new.id,
        user_nombre_completo,
        new.email,
        default_rol
    )
    ON CONFLICT (id) DO UPDATE SET
        nombre_completo = CASE 
            WHEN public.tabla_usuario.nombre_completo = 'Usuario Registrado' OR public.tabla_usuario.nombre_completo = split_part(EXCLUDED.correo, '@', 1)
            THEN EXCLUDED.nombre_completo
            ELSE public.tabla_usuario.nombre_completo
        END,
        updated_at = NOW();
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
