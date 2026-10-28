-- =========================================================================
-- MIGRACIÓN 014: MEJORA DE METADATOS Y ASIGNACIÓN DE ROLES PARA OAUTH (AZURE AD)
-- =========================================================================
-- Actualiza la función handle_new_user() para capturar nombres reales desde
-- Microsoft Graph (full_name / name) y resolver roles institucionales según el dominio.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER 
SECURITY DEFINER
AS $$
DECLARE
    default_rol public.rol_usuario;
    user_nombre_completo VARCHAR(255);
BEGIN
    -- 1. Capturar nombre completo con prioridad:
    --    - metadata explícita (nombre_completo)
    --    - claims de Microsoft Entra ID / Graph (full_name o name)
    --    - fallback al alias del correo electrónico
    user_nombre_completo := COALESCE(
        NULLIF(TRIM(new.raw_user_meta_data->>'nombre_completo'), ''),
        NULLIF(TRIM(new.raw_user_meta_data->>'full_name'), ''),
        NULLIF(TRIM(new.raw_user_meta_data->>'name'), ''),
        split_part(new.email, '@', 1)
    );

    -- 2. Decidir el rol inicial:
    --    - Si viene definido explícitamente en metadata (ej. creado por admin con API), se respeta.
    --    - Si el correo pertenece a estudiantes (@alumnos.utalca.cl), rol ESTUDIANTE.
    --    - Si el correo pertenece a docentes/funcionarios (@utalca.cl), rol DOCENTE.
    --    - Por defecto para cualquier otro caso, ESTUDIANTE.
    default_rol := CASE 
        WHEN new.raw_user_meta_data->>'rol' IN ('ADMIN', 'DOCENTE', 'ESTUDIANTE') 
        THEN (new.raw_user_meta_data->>'rol')::public.rol_usuario
        WHEN new.email ILIKE '%@alumnos.utalca.cl' THEN 'ESTUDIANTE'::public.rol_usuario
        WHEN new.email ILIKE '%@utalca.cl' THEN 'DOCENTE'::public.rol_usuario
        ELSE 'ESTUDIANTE'::public.rol_usuario
    END;

    -- 3. Insertar o actualizar el registro en tabla_usuario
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
