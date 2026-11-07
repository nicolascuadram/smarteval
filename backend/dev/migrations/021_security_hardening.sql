-- =========================================================================
-- MIGRACIÓN 021: HARDENING DE SEGURIDAD (RLS Y FUNCIONES SECURITY DEFINER)
-- =========================================================================

-- 1. Habilitar Row Level Security (RLS) en tablas públicas huérfanas
ALTER TABLE public.tabla_vector ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tabla_configuracion ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tabla_registro ENABLE ROW LEVEL SECURITY;

-- 2. Políticas RLS para tabla_vector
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

-- 3. Políticas RLS para tabla_configuracion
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

-- 4. Políticas RLS para tabla_registro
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

-- 5. Hardening de funciones SECURITY DEFINER (CWE-426: SET search_path = public, pg_temp)

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER 
SECURITY DEFINER -- Permite ejecutar la función con privilegios elevados del sistema
SET search_path = public, pg_temp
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

    -- 2. Decidir el rol inicial con validación estricta de lista blanca docente:
    --    - Si viene con rol ADMIN o ya existe como ADMIN en tabla_usuario, se respeta.
    --    - Si el correo pertenece a docentes (@utalca.cl), debe existir en tabla_docente_autorizado
    --      o estar ya registrado como DOCENTE en tabla_usuario. De lo contrario, se rechaza la inserción.
    --    - Si el correo pertenece a estudiantes (@alumnos.utalca.cl), rol ESTUDIANTE.
    --    - Por defecto para cualquier otro caso institucional, ESTUDIANTE.
    IF new.raw_user_meta_data->>'rol' = 'ADMIN' OR EXISTS (
        SELECT 1 FROM public.tabla_usuario WHERE LOWER(correo) = LOWER(new.email) AND rol = 'ADMIN'
    ) THEN
        default_rol := 'ADMIN'::public.rol_usuario;
    ELSIF new.email ILIKE '%@utalca.cl' THEN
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

CREATE OR REPLACE FUNCTION public.cambiar_dimension_embeddings(nueva_dimension INT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    TRUNCATE TABLE public.tabla_vector;
    EXECUTE format('ALTER TABLE public.tabla_vector ALTER COLUMN embedding TYPE VECTOR(%s);', nueva_dimension);
    EXECUTE format('
        CREATE OR REPLACE FUNCTION public.match_documents (
            query_embedding VECTOR(%s),
            match_count INT DEFAULT 10,
            filter JSONB DEFAULT ''{}''::jsonb,
            archivos_filter UUID[] DEFAULT NULL
        )
        RETURNS TABLE (
            id UUID,
            content TEXT,
            metadata JSONB,
            similarity FLOAT
        )
        LANGUAGE plpgsql
        AS $func$
        BEGIN
            RETURN QUERY
            SELECT
                tabla_vector.id,
                tabla_vector.content,
                tabla_vector.metadata,
                (1 - (tabla_vector.embedding <=> query_embedding))::FLOAT AS similarity
            FROM public.tabla_vector
            WHERE tabla_vector.metadata @> filter
              AND (archivos_filter IS NULL OR tabla_vector.ref_archivo = ANY(archivos_filter))
              AND tabla_vector.embedding IS NOT NULL
            ORDER BY tabla_vector.embedding <=> query_embedding
            LIMIT match_count;
        END;
        $func$;
    ', nueva_dimension);

    UPDATE public.tabla_configuracion_ia
    SET dimension_embedding = nueva_dimension, updated_at = NOW()
    WHERE id = 1;

    UPDATE public.tabla_archivo
    SET estado_indexacion = 'NOT_INDEXED'
    WHERE id IS NOT NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_es_docente_autorizado(p_correo TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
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

CREATE OR REPLACE FUNCTION public.fn_asignar_archivo_destacado(p_archivo_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_eval_id UUID;
    v_tipo_doc public.tipo_documento_academico;
    v_es_destacado BOOLEAN;
BEGIN
    SELECT ref_evaluacion, tipo_documento, es_destacado 
    INTO v_eval_id, v_tipo_doc, v_es_destacado
    FROM public.tabla_archivo
    WHERE id = p_archivo_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Archivo no encontrado: %', p_archivo_id;
    END IF;

    IF v_tipo_doc NOT IN ('DOCUMENTO', 'INSTRUMENTO') THEN
        RAISE EXCEPTION 'Solo los archivos de tipo DOCUMENTO o INSTRUMENTO pueden ser destacados';
    END IF;

    -- Si ya es destacado, desmarcarlo
    IF v_es_destacado THEN
        UPDATE public.tabla_archivo
        SET es_destacado = false, updated_at = NOW()
        WHERE id = p_archivo_id;
        RETURN false;
    END IF;

    -- Desmarcar cualquier otro archivo destacado del mismo tipo en la evaluación
    UPDATE public.tabla_archivo
    SET es_destacado = false, updated_at = NOW()
    WHERE ref_evaluacion = v_eval_id
      AND tipo_documento = v_tipo_doc
      AND es_destacado = true;

    -- Marcar el archivo actual como destacado
    UPDATE public.tabla_archivo
    SET es_destacado = true, updated_at = NOW()
    WHERE id = p_archivo_id;

    RETURN true;
END;
$$;
