-- =========================================================================
-- CREACIÓN Y CONFIGURACIÓN DEL USUARIO ADMINISTRADOR EN SUPABASE
-- =========================================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

DO $$
DECLARE
    admin_id UUID := '41ead4d6-4792-487b-a0cf-bee91725aabb';
    admin_email TEXT := '{{ADMIN_EMAIL}}';
    admin_pass TEXT := '{{ADMIN_PASS}}';
    admin_name TEXT := 'Administrador SmartEval';
    encrypted_pass TEXT;
BEGIN
    -- Fallbacks defensivos si los placeholders no fueron sustituidos
    IF admin_email LIKE '{{%}}' OR admin_email IS NULL OR admin_email = '' THEN
        admin_email := 'admin@smarteval.cl';
    END IF;
    IF admin_pass LIKE '{{%}}' OR admin_pass IS NULL OR admin_pass = '' THEN
        admin_pass := 'Admin1234!';
    END IF;

    encrypted_pass := extensions.crypt(admin_pass, extensions.gen_salt('bf'));

    -- 1. Insertar o actualizar en auth.users
    INSERT INTO auth.users (
        instance_id,
        id,
        aud,
        role,
        email,
        encrypted_password,
        email_confirmed_at,
        invited_at,
        confirmation_token,
        confirmation_sent_at,
        recovery_token,
        recovery_sent_at,
        email_change_token_new,
        email_change,
        email_change_sent_at,
        last_sign_in_at,
        raw_app_meta_data,
        raw_user_meta_data,
        is_super_admin,
        created_at,
        updated_at,
        phone,
        phone_confirmed_at,
        phone_change,
        phone_change_token,
        phone_change_sent_at,
        email_change_token_current,
        email_change_confirm_status,
        banned_until,
        reauthentication_token,
        reauthentication_sent_at,
        is_sso_user,
        deleted_at,
        is_anonymous
    ) VALUES (
        '00000000-0000-0000-0000-000000000000',
        admin_id,
        'authenticated',
        'authenticated',
        admin_email,
        encrypted_pass,
        NOW(),
        NULL,
        '',
        NULL,
        '',
        NULL,
        '',
        '',
        NULL,
        NOW(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('nombre_completo', admin_name, 'rol', 'ADMIN'),
        false,
        NOW(),
        NOW(),
        NULL,
        NULL,
        '',
        '',
        NULL,
        '',
        0,
        NULL,
        '',
        NULL,
        false,
        NULL,
        false
    )
    ON CONFLICT (id) DO UPDATE
    SET 
        email = admin_email,
        encrypted_password = encrypted_pass,
        raw_user_meta_data = jsonb_build_object('nombre_completo', admin_name, 'rol', 'ADMIN'),
        confirmation_token = '',
        recovery_token = '',
        email_change_token_new = '',
        email_change = '',
        email_change_token_current = '',
        reauthentication_token = '',
        phone_change = '',
        phone_change_token = '',
        email_confirmed_at = NOW(),
        updated_at = NOW();

    -- 2. Insertar o actualizar identidad en auth.identities
    INSERT INTO auth.identities (
        id,
        user_id,
        identity_data,
        provider,
        provider_id,
        last_sign_in_at,
        created_at,
        updated_at
    ) VALUES (
        gen_random_uuid(),
        admin_id,
        jsonb_build_object('sub', admin_id::text, 'email', admin_email),
        'email',
        admin_id::text,
        NOW(),
        NOW(),
        NOW()
    )
    ON CONFLICT (provider, provider_id) DO UPDATE
    SET
        identity_data = jsonb_build_object('sub', admin_id::text, 'email', admin_email),
        updated_at = NOW();

    -- 3. Insertar o actualizar en public.tabla_usuario con requiere_cambio_clave = TRUE
    INSERT INTO public.tabla_usuario (id, nombre_completo, correo, rol, requiere_cambio_clave)
    VALUES (admin_id, admin_name, admin_email, 'ADMIN', TRUE)
    ON CONFLICT (id) DO UPDATE
    SET 
        rol = 'ADMIN',
        correo = admin_email,
        nombre_completo = admin_name,
        requiere_cambio_clave = TRUE,
        updated_at = NOW();

    RAISE NOTICE 'Cuenta Admin (%) configurada correctamente (requiere_cambio_clave = TRUE).', admin_email;
END $$;
