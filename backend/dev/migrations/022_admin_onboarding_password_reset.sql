-- Migración 022: Onboarding de Administrador y Control de Cambio Obligatorio de Clave
ALTER TABLE public.tabla_usuario 
ADD COLUMN IF NOT EXISTS requiere_cambio_clave BOOLEAN DEFAULT FALSE NOT NULL;

-- Función RPC segura para completar el onboarding y desbloquear el panel
CREATE OR REPLACE FUNCTION public.fn_completar_onboarding_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_user_rol public.rol_usuario;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Usuario no autenticado.';
    END IF;

    SELECT rol INTO v_user_rol FROM public.tabla_usuario WHERE id = v_user_id;

    IF v_user_rol != 'ADMIN' THEN
        RAISE EXCEPTION 'Solo los administradores pueden completar este onboarding.';
    END IF;

    UPDATE public.tabla_usuario
    SET 
        requiere_cambio_clave = FALSE,
        updated_at = NOW()
    WHERE id = v_user_id;

    RETURN TRUE;
END;
$$;

COMMENT ON FUNCTION public.fn_completar_onboarding_admin() IS 
'Desactiva el requerimiento de cambio obligatorio de contraseña para el administrador autenticado una vez completado el flujo de onboarding.';

GRANT EXECUTE ON FUNCTION public.fn_completar_onboarding_admin() TO authenticated;
