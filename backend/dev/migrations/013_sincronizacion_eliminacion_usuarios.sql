-- =========================================================================
-- MIGRACIÓN 013: Sincronización Bidireccional de Eliminación de Usuarios
-- SmartEval — Vinculación completa de borrado entre auth.users y public.tabla_usuario
-- =========================================================================

-- 1. Función para eliminar perfil en public.tabla_usuario al borrar usuario en auth.users
CREATE OR REPLACE FUNCTION public.handle_user_deleted()
RETURNS TRIGGER AS $$
BEGIN
    IF pg_trigger_depth() > 1 THEN
        RETURN OLD;
    END IF;
    DELETE FROM public.tabla_usuario WHERE id = OLD.id;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger sobre auth.users para replicar borrado en tabla_usuario
DROP TRIGGER IF EXISTS on_auth_user_deleted ON auth.users;
CREATE TRIGGER on_auth_user_deleted
    AFTER DELETE ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_user_deleted();

COMMENT ON FUNCTION public.handle_user_deleted() IS 
'Elimina en cascada el perfil público en tabla_usuario cuando una cuenta es eliminada en auth.users.';

-- 2. Función para eliminar cuenta en auth.users al borrar perfil en public.tabla_usuario
CREATE OR REPLACE FUNCTION public.handle_tabla_usuario_deleted()
RETURNS TRIGGER AS $$
BEGIN
    IF pg_trigger_depth() > 1 THEN
        RETURN OLD;
    END IF;
    DELETE FROM auth.users WHERE id = OLD.id;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger sobre public.tabla_usuario para replicar borrado en auth.users
DROP TRIGGER IF EXISTS on_tabla_usuario_deleted ON public.tabla_usuario;
CREATE TRIGGER on_tabla_usuario_deleted
    AFTER DELETE ON public.tabla_usuario
    FOR EACH ROW EXECUTE FUNCTION public.handle_tabla_usuario_deleted();

COMMENT ON FUNCTION public.handle_tabla_usuario_deleted() IS 
'Elimina en cascada la cuenta en auth.users cuando un registro de usuario es eliminado en tabla_usuario.';
