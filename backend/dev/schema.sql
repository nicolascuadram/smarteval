-- =========================================================================
-- TIPOS DE DATOS (IDEMPOTENTES)
-- =========================================================================
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'rol_usuario') THEN
        CREATE TYPE public.rol_usuario AS ENUM ('ADMIN', 'DOCENTE', 'ESTUDIANTE');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipo_evaluacion') THEN
        CREATE TYPE public.tipo_evaluacion AS ENUM ('PRUEBA', 'LABORATORIO', 'TAREA', 'PROYECTO', 'QUIZ', 'OTRO');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'estado_evaluacion') THEN
        CREATE TYPE public.estado_evaluacion AS ENUM ('OCULTO', 'VISIBLE');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipo_documento_academico') THEN
        CREATE TYPE public.tipo_documento_academico AS ENUM ('DOCUMENTO', 'INSTRUMENTO', 'APOYO');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'origen_documento') THEN
        CREATE TYPE public.origen_documento AS ENUM ('SUBIDO', 'PLANTILLA', 'IA', 'MANUAL');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipo_acceso') THEN
        CREATE TYPE public.tipo_acceso AS ENUM ('QR_SCAN', 'DIRECT_LINK');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'estado_indexacion') THEN
        CREATE TYPE public.estado_indexacion AS ENUM ('PROCESSING', 'SUCCESS', 'FAILED', 'NOT_INDEXED');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'estado_visibilidad_archivo') THEN
        CREATE TYPE public.estado_visibilidad_archivo AS ENUM ('OCULTO', 'VISIBLE', 'PROGRAMADO');
    END IF;
END $$;

-- =========================================================================
-- EXTENSIONES Y CONFIGURACIÓN PREVIA
-- =========================================================================
-- Activar la extensión de vectores en el esquema público
CREATE EXTENSION IF NOT EXISTS vector;

-- =========================================================================
-- TABLA USUARIO
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.tabla_usuario (
    id UUID PRIMARY KEY,
    nombre_completo VARCHAR(255) NOT NULL,
    correo VARCHAR(255) NOT NULL UNIQUE,
    rol public.rol_usuario DEFAULT 'ESTUDIANTE'::public.rol_usuario NOT NULL,
    requiere_cambio_clave BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,

    -- Restricción de seguridad para forzar correos institucionales
    CONSTRAINT chk_correo CHECK (correo LIKE '%@%')
);

-- Asegurar compatibilidad en bases de datos existentes donde tabla_usuario ya fue creada
ALTER TABLE public.tabla_usuario 
ADD COLUMN IF NOT EXISTS requiere_cambio_clave BOOLEAN DEFAULT FALSE NOT NULL;

COMMENT ON TABLE public.tabla_usuario IS 'Almacena la información de perfil público y los roles de acceso de la plataforma vinculados a Supabase Auth.';

-- =========================================================================
-- TABLA CURSO
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.tabla_curso (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,      -- Ej: 'Estructuras de Datos'
    descripcion VARCHAR(200) NOT NULL, -- Ej: 'Curso de estructuras de datos'
    codigo VARCHAR(50),                -- Opcional. Ej: 'COMP-412'
    periodo VARCHAR(20) NOT NULL,      -- Ej: '2026-S1' (Semestre/Año)
    ref_docente UUID NOT NULL,         -- El profesor titular a cargo del curso
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,

    -- RELACIÓN: Un curso pertenece a un usuario (que debe ser DOCENTE)
    CONSTRAINT fk_curso_docente
        FOREIGN KEY (ref_docente) 
        REFERENCES public.tabla_usuario(id)
        ON DELETE RESTRICT, -- Impide borrar un docente si tiene cursos activos

    -- Unicidad lógica: No pueden existir dos cursos con el mismo código en el mismo periodo
    CONSTRAINT uq_curso_periodo UNIQUE (codigo, periodo)
);

-- Asegurar compatibilidad en bases de datos existentes donde tabla_curso ya fue creada con NOT NULL
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_schema = 'public' 
          AND table_name = 'tabla_curso' 
          AND column_name = 'codigo' 
          AND is_nullable = 'NO'
    ) THEN
        ALTER TABLE public.tabla_curso ALTER COLUMN codigo DROP NOT NULL;
    END IF;
END $$;

COMMENT ON TABLE public.tabla_curso IS 'Almacena las asignaturas creadas por los docentes en la plataforma.';

-- =========================================================================
-- TABLA GESTORES DE CURSO
-- =========================================================================
-- Los gestores de curso incluyen al docente creador del curso, a los ayudantes que tienen ciertos
-- permisos de gestión del material, y a los docentes invitados con todos los permisos.
CREATE TABLE IF NOT EXISTS public.tabla_gestor_curso (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ref_usuario UUID NOT NULL, -- A traves del rol del usuario sabemos si es un ayudante (estudiante) o un docente.
    ref_curso UUID NOT NULL,

    CONSTRAINT fk_gestor_usuario
        FOREIGN KEY (ref_usuario) 
        REFERENCES public.tabla_usuario(id)
        ON DELETE CASCADE,
        
    CONSTRAINT fk_gestor_curso
        FOREIGN KEY (ref_curso) 
        REFERENCES public.tabla_curso(id)
        ON DELETE CASCADE,

    -- Restricción: Un usuario no puede ser gestor dos veces en el mismo curso
    CONSTRAINT uq_usuario_curso UNIQUE (ref_usuario, ref_curso)
);

COMMENT ON TABLE public.tabla_gestor_curso IS 'Tabla pivote que asigna permisos de gestores de curso (DOCENTES o ayudantes) a cuentas de estudiantes para cursos específicos.';

-- =========================================================================
-- TABLA EVALUACION
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.tabla_evaluacion (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ref_curso UUID NOT NULL,
    ref_gestor UUID NOT NULL,
    titulo VARCHAR(255) NOT NULL, -- Ej: 'Certamen 1' o 'Laboratorio de Redes'
    tipo public.tipo_evaluacion NOT NULL,
    slug_url VARCHAR(100) NOT NULL UNIQUE, -- Código único inyectado en el QR (Ej: 'inf-312-e1')
    estado public.estado_evaluacion DEFAULT 'OCULTO'::public.estado_evaluacion NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,

    -- RELACIÓN: Si se elimina un curso, se borran todas sus evaluaciones en cascada
    CONSTRAINT fk_evaluacion_curso
        FOREIGN KEY (ref_curso) 
        REFERENCES public.tabla_curso(id)
        ON DELETE CASCADE,
    
    CONSTRAINT fk_evaluacion_gestor
        FOREIGN KEY (ref_gestor) 
        REFERENCES public.tabla_usuario(id)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_evaluacion_curso_estado ON public.tabla_evaluacion(ref_curso, estado);

COMMENT ON TABLE public.tabla_evaluacion IS 'Almacena los repositorios de evaluación que concentran los archivos y se vinculan a los códigos QR.';

-- =========================================================================
-- TABLA CONTROL DE ACCESO
-- =========================================================================
-- Sostiene la lista blanca de estudiantes autorizados para acceder a un curso
CREATE TABLE IF NOT EXISTS public.tabla_control_acceso (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ref_curso UUID NOT NULL,
    correo_autorizado VARCHAR(255) NOT NULL, -- Correo del alumno que puede entrar (registrado o pendiente)
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,

    CONSTRAINT fk_control_acceso_curso
        FOREIGN KEY (ref_curso) 
        REFERENCES public.tabla_curso(id) 
        ON DELETE CASCADE,

    -- Restricción de seguridad para forzar correos institucionales a nivel de base de datos
    CONSTRAINT chk_correo_autorizado CHECK (correo_autorizado LIKE '%@%'),

    -- Evita duplicar el mismo correo en la lista blanca de un mismo curso
    CONSTRAINT uq_curso_correo UNIQUE (ref_curso, correo_autorizado)
);

COMMENT ON TABLE public.tabla_control_acceso IS 'Lista blanca de correos institucionales autorizados para visualizar un curso restringido y sus evaluaciones.';

-- =========================================================================
-- TABLA DOCENTE AUTORIZADO (LISTA BLANCA INSTITUCIONAL)
-- =========================================================================
-- Almacena los correos de docentes habilitados por el administrador para registrarse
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

CREATE INDEX IF NOT EXISTS idx_docente_autorizado_correo 
ON public.tabla_docente_autorizado(LOWER(correo));

-- =========================================================================
-- TABLA ARCHIVO
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.tabla_archivo (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ref_evaluacion UUID NOT NULL,
    ref_gestor UUID NOT NULL,
    nombre VARCHAR(255) NOT NULL,
    tipo_mime VARCHAR(100) NOT NULL, -- Ej: 'application/pdf', 'video/mp4', 'image/png' (para el visor polimórfico)
    storage_path TEXT NOT NULL,      -- Ruta física exacta dentro del Bucket Privado de Supabase Storage
    tipo_documento public.tipo_documento_academico NOT NULL,
    origen public.origen_documento DEFAULT 'SUBIDO'::public.origen_documento NOT NULL,
    qr_inyectado BOOLEAN DEFAULT FALSE NOT NULL,
    
    -- ESTADO DE VISIBILIDAD: OCULTO (por defecto), VISIBLE (inmediato) o PROGRAMADO (con fecha_disponibilidad)
    estado_visibilidad public.estado_visibilidad_archivo DEFAULT 'OCULTO'::public.estado_visibilidad_archivo NOT NULL,
    fecha_disponibilidad TIMESTAMPTZ, 
    
    -- ESTRUCTURA EDITABLE: Almacena el borrador JSON por bloques si el origen es PLANTILLA o IA
    datos_plantilla JSONB,

    es_contexto_ia BOOLEAN DEFAULT FALSE NOT NULL,
    estado_indexacion public.estado_indexacion DEFAULT 'NOT_INDEXED' NOT NULL,
    es_destacado BOOLEAN DEFAULT FALSE NOT NULL,

    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,

    -- Restricción de seguridad para forzar rutas únicas
    CONSTRAINT uq_storage_path UNIQUE (storage_path),

    -- Restricción: datos_plantilla solo es válido cuando el documento proviene de PLANTILLA o IA
    CONSTRAINT chk_archivo_datos_plantilla
        CHECK (datos_plantilla IS NULL OR origen IN ('PLANTILLA', 'IA')),

    -- RELACIÓN: Si se elimina el repositorio de la evaluación, se purga la metadata de sus archivos
    CONSTRAINT fk_archivo_evaluacion
        FOREIGN KEY (ref_evaluacion) 
        REFERENCES public.tabla_evaluacion(id)
        ON DELETE CASCADE,
    
    CONSTRAINT fk_archivo_gestor
        FOREIGN KEY (ref_gestor) 
        REFERENCES public.tabla_usuario(id)
        ON DELETE CASCADE
);

-- Garantizar idempotencia si tabla_archivo ya existía en entornos previos
ALTER TABLE public.tabla_archivo ADD COLUMN IF NOT EXISTS estado_visibilidad public.estado_visibilidad_archivo NOT NULL DEFAULT 'OCULTO'::public.estado_visibilidad_archivo;
ALTER TABLE public.tabla_archivo ADD COLUMN IF NOT EXISTS datos_plantilla JSONB;
ALTER TABLE public.tabla_archivo ADD COLUMN IF NOT EXISTS es_contexto_ia BOOLEAN DEFAULT FALSE NOT NULL;
ALTER TABLE public.tabla_archivo ADD COLUMN IF NOT EXISTS estado_indexacion public.estado_indexacion DEFAULT 'NOT_INDEXED' NOT NULL;
ALTER TABLE public.tabla_archivo ADD COLUMN IF NOT EXISTS es_destacado BOOLEAN NOT NULL DEFAULT false;

COMMENT ON TABLE public.tabla_archivo IS 'Almacena los metadatos, etiquetas técnicas y restricciones horarias de los archivos subidos a una evaluación.';
COMMENT ON COLUMN public.tabla_archivo.datos_plantilla IS 'Estructura JSON con los bloques, configuración y contenido editable cuando origen = ''PLANTILLA'' o ''IA''. NULL para archivos subidos manualmente.';
COMMENT ON COLUMN public.tabla_archivo.es_destacado IS 'Indica si el archivo es el material oficial destacado de la evaluación (máximo 1 DOCUMENTO y 1 INSTRUMENTO por evaluación).';

-- =========================================================================
-- TABLA ACCESO
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.tabla_acceso (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ref_evaluacion UUID NOT NULL,
    ref_usuario UUID,    -- NULL si accede como usuario Invitado (anónimo), UUID si es Estudiante Registrado
    tipo_acceso public.tipo_acceso DEFAULT 'QR_SCAN'::public.tipo_acceso NOT NULL, -- 'QR_SCAN' o 'DIRECT_LINK'
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,

    -- RELACIONES: Integridad referencial ante limpiezas del sistema
    CONSTRAINT fk_acceso_evaluacion
        FOREIGN KEY (ref_evaluacion) 
        REFERENCES public.tabla_evaluacion(id)
        ON DELETE CASCADE,
        
    CONSTRAINT fk_acceso_usuario
        FOREIGN KEY (ref_usuario) 
        REFERENCES public.tabla_usuario(id)
        ON DELETE CASCADE
);

COMMENT ON TABLE public.tabla_acceso IS 'Registra cada escaneo o acceso a una evaluación, soportando tanto el historial de estudiantes como las métricas agregadas.';

-- Garantizar que no queden restricciones residuales si ref_curso existió en pruebas intermedias
ALTER TABLE public.tabla_acceso DROP CONSTRAINT IF EXISTS fk_acceso_curso;
ALTER TABLE public.tabla_acceso DROP CONSTRAINT IF EXISTS chk_acceso_destino;
ALTER TABLE public.tabla_acceso DROP COLUMN IF EXISTS ref_curso CASCADE;

-- =========================================================================
-- TABLA NOTIFICACION
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.tabla_notificacion (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ref_usuario UUID NOT NULL,       -- El usuario registrado que recibe la alerta
    ref_evaluacion UUID,             -- Opcional: evaluación asociada (si aplica)
    ref_curso UUID,                  -- Opcional: curso asociado (si aplica)
    ref_emisor UUID,                 -- Opcional: docente o usuario que disparó el evento
    tipo_evento VARCHAR(50) NOT NULL DEFAULT 'AVISO_DOCENTE',
    url_destino TEXT NOT NULL DEFAULT '/',
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    titulo VARCHAR(150) NOT NULL,    -- Ej: '¡Nuevo material disponible!'
    mensaje TEXT NOT NULL,           -- Ej: 'El docente ha liberado el Solucionario del Certamen 1.'
    leido BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,

    -- RELACIONES EN CASCADA
    CONSTRAINT fk_notificacion_usuario
        FOREIGN KEY (ref_usuario) 
        REFERENCES public.tabla_usuario(id) 
        ON DELETE CASCADE,
        
    CONSTRAINT fk_notificacion_evaluacion
        FOREIGN KEY (ref_evaluacion) 
        REFERENCES public.tabla_evaluacion(id) 
        ON DELETE CASCADE,

    CONSTRAINT fk_notificacion_curso
        FOREIGN KEY (ref_curso) 
        REFERENCES public.tabla_curso(id) 
        ON DELETE CASCADE,

    CONSTRAINT fk_notificacion_emisor
        FOREIGN KEY (ref_emisor) 
        REFERENCES public.tabla_usuario(id) 
        ON DELETE SET NULL
);

-- Garantizar idempotencia en tabla_notificacion si fue creada en revisiones iniciales
ALTER TABLE public.tabla_notificacion ALTER COLUMN ref_evaluacion DROP NOT NULL;
ALTER TABLE public.tabla_notificacion ADD COLUMN IF NOT EXISTS ref_curso UUID REFERENCES public.tabla_curso(id) ON DELETE CASCADE;
ALTER TABLE public.tabla_notificacion ADD COLUMN IF NOT EXISTS ref_emisor UUID REFERENCES public.tabla_usuario(id) ON DELETE SET NULL;
ALTER TABLE public.tabla_notificacion ADD COLUMN IF NOT EXISTS tipo_evento VARCHAR(50) NOT NULL DEFAULT 'AVISO_DOCENTE';
ALTER TABLE public.tabla_notificacion ADD COLUMN IF NOT EXISTS url_destino TEXT NOT NULL DEFAULT '/';
ALTER TABLE public.tabla_notificacion ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON TABLE public.tabla_notificacion IS 'Almacena el historial de alertas generadas para los usuarios registrados en el sistema.';

-- Habilitar el motor de réplica Realtime de Supabase específicamente para esta tabla
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' AND tablename = 'tabla_notificacion'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.tabla_notificacion;
    END IF;
END $$;

-- =========================================================================
-- TABLA SUSCRIPCION
-- =========================================================================
-- Resuelve a qué usuarios registrados notificar cuando cambie el estado de un archivo
CREATE TABLE IF NOT EXISTS public.tabla_suscripcion (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ref_usuario UUID NOT NULL,
    ref_evaluacion UUID NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,

    -- RELACIONES EN CASCADA
    CONSTRAINT fk_suscripcion_usuario
        FOREIGN KEY (ref_usuario) 
        REFERENCES public.tabla_usuario(id) 
        ON DELETE CASCADE,
        
    CONSTRAINT fk_suscripcion_evaluacion
        FOREIGN KEY (ref_evaluacion) 
        REFERENCES public.tabla_evaluacion(id) 
        ON DELETE CASCADE,

    -- Restricción: Un alumno no puede suscribirse dos veces al mismo repositorio
    CONSTRAINT uq_usuario_suscripcion UNIQUE (ref_usuario, ref_evaluacion)
);

COMMENT ON TABLE public.tabla_suscripcion IS 'Registra qué estudiantes registrados desean recibir alertas en tiempo real de una evaluación específica.';

-- =========================================================================
-- TABLA PUSH SUBSCRIPTION
-- =========================================================================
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

-- =========================================================================
-- TABLA REGISTRO
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.tabla_registro (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    contenedor_origen VARCHAR(100) NOT NULL, -- Identifica si el log viene de 'astro-frontend' o 'caddy-proxy'
    mensaje TEXT NOT NULL,                   -- El string o salida de consola exacta (stdout/stderr)
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

COMMENT ON TABLE public.tabla_registro IS 'Sumidero de logs automatizado que almacena las salidas de consola de los contenedores Docker.';

-- =========================================================================
-- TABLA DE VECTORES (ESTÁNDAR LANGCHAIN + PGVECTOR)
-- =========================================================================
-- Esta estructura mapea exactamente lo que el SupabaseVectorStore de LangChain
-- espera encontrar para insertar y consultar fragmentos de texto automáticamente.
CREATE TABLE IF NOT EXISTS public.tabla_vector (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ref_archivo UUID NOT NULL, -- Relación directa con el archivo origen
    
    -- Campos requeridos estrictamente por LangChain:
    content TEXT NOT NULL, -- El fragmento de texto plano (chunk)
    embedding VECTOR(1536), -- Vector de 1536 dimensiones (openai/text-embedding-3-small)
    metadata JSONB DEFAULT '{}'::jsonb NOT NULL, -- Metadatos del chunk (páginas, ref_curso, etc.)
    tsv TSVECTOR GENERATED ALWAYS AS (to_tsvector('spanish', content)) STORED, -- Búsqueda léxica / híbrida

    CONSTRAINT fk_vector_archivo
        FOREIGN KEY (ref_archivo) 
        REFERENCES public.tabla_archivo(id) 
        ON DELETE CASCADE
);

-- Garantizar idempotencia en tabla_vector
ALTER TABLE public.tabla_vector ADD COLUMN IF NOT EXISTS tsv TSVECTOR GENERATED ALWAYS AS (to_tsvector('spanish', content)) STORED;

COMMENT ON TABLE public.tabla_vector IS 'Fila por fragmento vectorizado. Estructura compatible con LangChain SupabaseVectorStore.';

-- =========================================================================
-- TABLA CONFIGURACIÓN DEL MODELO DE IA
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.tabla_configuracion (
    clave VARCHAR(50) PRIMARY KEY, -- Ej: 'MODELO_LLM_ACTIVO'
    valor TEXT NOT NULL,           -- Ej: 'google/gemini-2.5-flash' o 'meta/llama-3-70b'
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

COMMENT ON TABLE public.tabla_configuracion IS 'Almacena el identificador del modelo generativo activo en OpenRouter.';

-- Inyectamos por defecto el modelo generativo inicial recomendado para el proyecto
INSERT INTO public.tabla_configuracion (clave, valor)
VALUES ('MODELO_LLM_ACTIVO', 'google/gemini-2.5-flash')
ON CONFLICT (clave) DO NOTHING;

-- =========================================================================
-- ÍNDICES DE OPTIMIZACIÓN (IDEMPOTENTES)
-- =========================================================================
-- Acelera las búsquedas por rol para los paneles de administración y las uniones en consultas relacionales
CREATE INDEX IF NOT EXISTS idx_usuarios_rol ON public.tabla_usuario(rol);

-- Acelera el renderizado del Dashboard del Docente (/docente) al filtrar por su ID
CREATE INDEX IF NOT EXISTS idx_cursos_ref_docente ON public.tabla_curso(ref_docente);

-- Acelera la verificación de permisos en las tablas pivote durante las consultas relacionales
CREATE INDEX IF NOT EXISTS idx_gestores_ref_curso ON public.tabla_gestor_curso(ref_curso);
CREATE INDEX IF NOT EXISTS idx_gestores_ref_usuario ON public.tabla_gestor_curso(ref_usuario);

-- Acelera la búsqueda de listas blancas de acceso a cursos
CREATE INDEX IF NOT EXISTS idx_control_acceso_curso ON public.tabla_control_acceso(ref_curso);
CREATE INDEX IF NOT EXISTS idx_control_acceso_correo ON public.tabla_control_acceso(correo_autorizado);

-- Acelera los filtros de seguridad y tiempo ejecutados por el FileAccessService
CREATE INDEX IF NOT EXISTS idx_archivos_evaluacion_fecha ON public.tabla_archivo(ref_evaluacion, fecha_disponibilidad);
CREATE INDEX IF NOT EXISTS idx_archivos_evaluacion_visibilidad ON public.tabla_archivo(ref_evaluacion, estado_visibilidad, fecha_disponibilidad);
CREATE UNIQUE INDEX IF NOT EXISTS idx_archivo_destacado_unico ON public.tabla_archivo (ref_evaluacion, tipo_documento) WHERE es_destacado = true AND tipo_documento IN ('DOCUMENTO', 'INSTRUMENTO');

-- Acelera drásticamente la construcción del panel del estudiante (/estudiante) al buscar su historial
CREATE INDEX IF NOT EXISTS idx_accesos_ref_usuario ON public.tabla_acceso(ref_usuario) WHERE ref_usuario IS NOT NULL;

-- Acelera la carga de las evaluaciones en el panel del estudiante al aplicar filtros de disponibilidad y fecha
CREATE INDEX IF NOT EXISTS idx_accesos_evaluacion_fecha ON public.tabla_acceso(ref_evaluacion, created_at DESC);
DROP INDEX IF EXISTS public.idx_accesos_curso_fecha;

-- Acelera la carga de la bandeja de entrada del estudiante
CREATE INDEX IF NOT EXISTS idx_notificaciones_ref_usuario_leido ON public.tabla_notificacion(ref_usuario, leido);
CREATE INDEX IF NOT EXISTS idx_notif_ref_curso ON public.tabla_notificacion(ref_curso);
CREATE INDEX IF NOT EXISTS idx_notif_usuario_no_leidas ON public.tabla_notificacion(ref_usuario) WHERE leido = FALSE;
CREATE INDEX IF NOT EXISTS idx_notif_usuario_cronologico ON public.tabla_notificacion(ref_usuario, created_at DESC);

-- Acelera la búsqueda de suscripciones push por usuario
CREATE INDEX IF NOT EXISTS idx_push_sub_usuario ON public.tabla_push_subscription(ref_usuario);

-- Acelera el proceso de envío masivo de alertas cuando el NotificationService gatilla una actualización
CREATE INDEX IF NOT EXISTS idx_suscripciones_evaluacion ON public.tabla_suscripcion(ref_evaluacion);

-- Creamos un índice HNSW (Hierarchical Navigable Small World) que es el más eficiente 
-- en pgvector para búsquedas rápidas por similitud coseno (<=>).
CREATE INDEX IF NOT EXISTS idx_contexto_embeddings_hnsw 
ON public.tabla_vector 
USING hnsw (embedding vector_cosine_ops);

-- Índice GIN para acelerar búsquedas Full Text Search en español
CREATE INDEX IF NOT EXISTS idx_tabla_vector_tsv 
ON public.tabla_vector 
USING gin(tsv);

-- Mantenemos el índice cronológico para que el administrador vea siempre lo más reciente al entrar a /admin/logs
CREATE INDEX IF NOT EXISTS idx_registros_created_at ON public.tabla_registro(created_at DESC);

-- Aceleración de consultas de archivos marcados como contexto
CREATE INDEX IF NOT EXISTS idx_archivos_contexto_ia ON public.tabla_archivo(ref_evaluacion, es_contexto_ia, estado_indexacion);

-- Aceleración de búsqueda insensible a mayúsculas de docentes autorizados
CREATE INDEX IF NOT EXISTS idx_docente_autorizado_correo ON public.tabla_docente_autorizado(LOWER(correo));

-- =========================================================================
-- TRIGGER DE USUARIOS
-- =========================================================================
-- Esta función se ejecuta automáticamente a nivel de sistema base cuando un registro
-- entra en la tabla privada auth.users de Supabase.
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

-- Creamos el disparador que vincula la tabla interna de Supabase con nuestra función
CREATE OR REPLACE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =========================================================================
-- TRIGGERS DE SINCRONIZACIÓN BIDIRECCIONAL DE BORRADO DE USUARIOS
-- =========================================================================
-- Función para eliminar perfil en public.tabla_usuario al borrar usuario en auth.users
CREATE OR REPLACE FUNCTION public.handle_user_deleted()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF pg_trigger_depth() > 1 THEN
        RETURN OLD;
    END IF;
    DELETE FROM public.tabla_usuario WHERE id = OLD.id;
    RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_deleted ON auth.users;
CREATE TRIGGER on_auth_user_deleted
    AFTER DELETE ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_user_deleted();

COMMENT ON FUNCTION public.handle_user_deleted() IS 
'Elimina en cascada el perfil público en tabla_usuario cuando una cuenta es eliminada en auth.users.';

-- Función para eliminar cuenta en auth.users al borrar perfil en public.tabla_usuario
CREATE OR REPLACE FUNCTION public.handle_tabla_usuario_deleted()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF pg_trigger_depth() > 1 THEN
        RETURN OLD;
    END IF;
    DELETE FROM auth.users WHERE id = OLD.id;
    RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS on_tabla_usuario_deleted ON public.tabla_usuario;
CREATE TRIGGER on_tabla_usuario_deleted
    AFTER DELETE ON public.tabla_usuario
    FOR EACH ROW EXECUTE FUNCTION public.handle_tabla_usuario_deleted();

COMMENT ON FUNCTION public.handle_tabla_usuario_deleted() IS 
'Elimina en cascada la cuenta en auth.users cuando un registro de usuario es eliminado en tabla_usuario.';

-- =========================================================================
-- TRIGGERS DE VALIDACIÓN DE ROL DOCENTE EN CREACIÓN DE CURSOS
-- =========================================================================
-- Esta función se ejecuta automáticamente a nivel de sistema base cuando un registro
-- entra en la tabla tabla_curso de Supabase.
CREATE OR REPLACE FUNCTION public.validar_rol_docente()
RETURNS TRIGGER AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.tabla_usuario 
        WHERE id = NEW.ref_docente AND rol = 'DOCENTE'
    ) THEN
        RAISE EXCEPTION 'El usuario % no tiene rol DOCENTE', NEW.ref_docente;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_validar_docente_curso ON public.tabla_curso;
CREATE TRIGGER trg_validar_docente_curso
    BEFORE INSERT OR UPDATE OF ref_docente ON public.tabla_curso
    FOR EACH ROW EXECUTE FUNCTION public.validar_rol_docente();

-- =========================================================================
-- FUNCIÓN DE BÚSQUEDA SEMÁNTICA (RPC REQUERIDA POR LANGCHAIN)
-- =========================================================================
-- Permite que la búsqueda semántica e híbrida restrinja los fragmentos
-- exclusivamente a una lista de identificadores de archivos (UUID[])
-- seleccionados por el docente para una evaluación en específico.
CREATE OR REPLACE FUNCTION public.match_documents (
  query_embedding VECTOR,
  match_count INT DEFAULT 10,
  filter JSONB DEFAULT '{}'::jsonb,
  archivos_filter UUID[] DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  content TEXT,
  metadata JSONB,
  similarity FLOAT
)
LANGUAGE plpgsql
AS $$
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
$$;

-- Búsqueda Híbrida: Combina similitud vectorial (Dense) y Full-Text Search (Sparse) con RRF
CREATE OR REPLACE FUNCTION public.match_documents_hybrid (
    query_text TEXT,
    query_embedding VECTOR,
    match_count INT DEFAULT 10,
    filter JSONB DEFAULT '{}'::jsonb,
    rrf_k INT DEFAULT 60,
    archivos_filter UUID[] DEFAULT NULL
)
RETURNS TABLE (
    id UUID,
    content TEXT,
    metadata JSONB,
    similarity FLOAT
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    WITH dense_search AS (
        SELECT
            tv.id,
            ROW_NUMBER() OVER (ORDER BY tv.embedding <=> query_embedding) AS rank,
            (1 - (tv.embedding <=> query_embedding)) AS vector_similarity
        FROM public.tabla_vector tv
        WHERE tv.metadata @> filter
          AND (archivos_filter IS NULL OR tv.ref_archivo = ANY(archivos_filter))
          AND tv.embedding IS NOT NULL
        ORDER BY tv.embedding <=> query_embedding
        LIMIT GREATEST(match_count * 2, 20)
    ),
    sparse_search AS (
        SELECT
            tv.id,
            ROW_NUMBER() OVER (ORDER BY ts_rank_cd(tv.tsv, plainto_tsquery('spanish', query_text)) DESC) AS rank
        FROM public.tabla_vector tv
        WHERE tv.metadata @> filter
          AND (archivos_filter IS NULL OR tv.ref_archivo = ANY(archivos_filter))
          AND query_text IS NOT NULL 
          AND TRIM(query_text) <> ''
          AND tv.tsv @@ plainto_tsquery('spanish', query_text)
        ORDER BY ts_rank_cd(tv.tsv, plainto_tsquery('spanish', query_text)) DESC
        LIMIT GREATEST(match_count * 2, 20)
    ),
    combined AS (
        SELECT
            COALESCE(d.id, s.id) AS id,
            -- Reciprocal Rank Fusion (RRF): Ponderación 60% Dense + 40% Sparse
            (COALESCE(0.6 / (rrf_k + d.rank), 0.0) + COALESCE(0.4 / (rrf_k + s.rank), 0.0))::FLOAT AS rrf_score
        FROM dense_search d
        FULL OUTER JOIN sparse_search s ON d.id = s.id
    )
    SELECT
        tv.id,
        tv.content,
        tv.metadata,
        c.rrf_score AS similarity
    FROM combined c
    JOIN public.tabla_vector tv ON tv.id = c.id
    ORDER BY c.rrf_score DESC
    LIMIT match_count;
END;
$$;

-- Otorgar permisos de ejecución para roles de Supabase
GRANT EXECUTE ON FUNCTION public.match_documents_hybrid(TEXT, VECTOR, INT, JSONB, INT, UUID[]) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.match_documents(VECTOR, INT, JSONB, UUID[]) TO anon, authenticated, service_role;

-- =========================================================================
-- CONFIGURACIÓN GLOBAL DE IA (SINGLETON ADMINISTRATIVO)
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.tabla_configuracion_ia (
    id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    openrouter_api_key TEXT,
    modelo_embedding VARCHAR(100) DEFAULT 'openai/text-embedding-3-small' NOT NULL,
    dimension_embedding INT DEFAULT 1536 NOT NULL,
    modelo_vlm VARCHAR(100) DEFAULT 'google/gemini-2.5-flash' NOT NULL,
    modelo_llm_defecto VARCHAR(100) DEFAULT 'google/gemini-2.5-flash' NOT NULL,
    modelos_llm_disponibles JSONB DEFAULT '[
        {"id": "google/gemini-2.5-flash", "nombre": "Gemini 2.5 Flash", "es_defecto": true, "es_gratuito": false, "descripcion": "Rápido y excelente precisión para rúbricas"},
        {"id": "deepseek/deepseek-v4-flash:free", "nombre": "DeepSeek V4 Flash (Free)", "es_defecto": false, "es_gratuito": true, "descripcion": "Gratuito, veloz y excelente razonamiento"},
        {"id": "google/gemma-4-31b:free", "nombre": "Gemma 4 31B (Free)", "es_defecto": false, "es_gratuito": true, "descripcion": "Gratuito, sobresaliente en seguimiento de instrucciones"},
        {"id": "qwen/qwen3.8-27b:free", "nombre": "Qwen 3.8 27B (Free)", "es_defecto": false, "es_gratuito": true, "descripcion": "Gratuito, gran solidez en esquemas estructurados"}
    ]'::jsonb NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_by UUID REFERENCES public.tabla_usuario(id)
);

COMMENT ON TABLE public.tabla_configuracion_ia IS 'Configuración global de Inteligencia Artificial del sistema (patrón Singleton id=1).';

INSERT INTO public.tabla_configuracion_ia (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- Función para cambiar dimensión de embeddings dinámicamente con soporte de alta dimensionalidad (> 2000)
CREATE OR REPLACE FUNCTION public.cambiar_dimension_embeddings(nueva_dimension INT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    -- 1. Vaciar la tabla de vectores previa para evitar incompatibilidad de dimensiones
    TRUNCATE TABLE public.tabla_vector;

    -- 2. Eliminar el índice HNSW existente para permitir la alteración a cualquier dimensión (hasta 16.000)
    DROP INDEX IF EXISTS public.idx_contexto_embeddings_hnsw;

    -- 3. Modificar la columna al nuevo tamaño vectorial
    EXECUTE format('ALTER TABLE public.tabla_vector ALTER COLUMN embedding TYPE VECTOR(%s);', nueva_dimension);

    -- 4. Recrear el índice HNSW únicamente si la dimensión es soportada (<= 2000 dimensiones)
    -- Si la dimensión es mayor a 2000 (ej. 2048, 3072, 4096), pgvector realiza búsqueda exacta KNN (Sequential Scan SIMD)
    -- con 100% de recall y altísimo rendimiento en la escala del sistema.
    IF nueva_dimension <= 2000 THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_contexto_embeddings_hnsw ON public.tabla_vector USING hnsw (embedding vector_cosine_ops);';
    END IF;

    -- 5. Recrear match_documents con la nueva dimensión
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

    -- 6. Actualizar configuración global
    UPDATE public.tabla_configuracion_ia
    SET dimension_embedding = nueva_dimension, updated_at = NOW()
    WHERE id = 1;

    -- 7. Invalidar estado de indexación de archivos
    UPDATE public.tabla_archivo
    SET estado_indexacion = 'NOT_INDEXED'
    WHERE id IS NOT NULL;
END;
$$;

-- =========================================================================
-- FUNCIONES AUXILIARES: CONTROL DE ACCESO A CURSOS
-- =========================================================================
-- Verifica si un curso no posee restricciones (es público)
CREATE OR REPLACE FUNCTION public.fn_es_curso_publico(p_curso_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT NOT EXISTS (
        SELECT 1 
        FROM public.tabla_control_acceso 
        WHERE ref_curso = p_curso_id
    );
$$;

-- Determina si un estudiante específico puede acceder a un curso
CREATE OR REPLACE FUNCTION public.fn_puede_estudiante_acceder_curso(p_curso_id UUID, p_correo TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    -- Si el curso es público (no tiene lista blanca), se permite el acceso
    IF NOT EXISTS (SELECT 1 FROM public.tabla_control_acceso WHERE ref_curso = p_curso_id) THEN
        RETURN TRUE;
    END IF;

    -- Si el curso es restringido, se requiere un correo válido
    IF p_correo IS NULL OR TRIM(p_correo) = '' THEN
        RETURN FALSE;
    END IF;

    -- Verificar coincidencia insensible a mayúsculas/minúsculas
    RETURN EXISTS (
        SELECT 1 
        FROM public.tabla_control_acceso 
        WHERE ref_curso = p_curso_id 
          AND LOWER(TRIM(correo_autorizado)) = LOWER(TRIM(p_correo))
    );
END;
$$;

-- Determina si un estudiante específico puede acceder a una evaluación dada
CREATE OR REPLACE FUNCTION public.fn_puede_estudiante_acceder_evaluacion(p_eval_id UUID, p_correo TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_curso_id UUID;
BEGIN
    SELECT ref_curso INTO v_curso_id
    FROM public.tabla_evaluacion
    WHERE id = p_eval_id;

    IF v_curso_id IS NULL THEN
        RETURN FALSE;
    END IF;

    RETURN public.fn_puede_estudiante_acceder_curso(v_curso_id, p_correo);
END;
$$;

-- =========================================================================
-- FUNCIONES AUXILIARES: ROLES Y GESTIÓN DE CURSOS Y EVALUACIONES (SECURITY DEFINER)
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

    -- A. Administrador del sistema
    IF EXISTS (
        SELECT 1 
        FROM public.tabla_usuario 
        WHERE id = p_user_id AND rol = 'ADMIN'
    ) THEN
        RETURN TRUE;
    END IF;

    -- B. Creador de la evaluación
    IF EXISTS (
        SELECT 1 
        FROM public.tabla_evaluacion 
        WHERE id = p_eval_id AND ref_gestor = p_user_id
    ) THEN
        RETURN TRUE;
    END IF;

    -- C. Docente titular del curso o co-docente/ayudante registrado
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

-- =========================================================================
-- FUNCIÓN RPC: fn_es_docente_autorizado
-- =========================================================================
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

COMMENT ON FUNCTION public.fn_es_docente_autorizado(TEXT) IS 
'Verifica si un correo institucional se encuentra pre-autorizado en la lista blanca de docentes o si ya posee rol DOCENTE/ADMIN.';

GRANT EXECUTE ON FUNCTION public.fn_es_docente_autorizado(TEXT) TO anon, authenticated, service_role;

-- =========================================================================
-- FUNCIÓN RPC: fn_asignar_archivo_destacado
-- =========================================================================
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

COMMENT ON FUNCTION public.fn_asignar_archivo_destacado(UUID) IS 
'Alterna el estado destacado de un archivo oficial (DOCUMENTO o INSTRUMENTO), garantizando atómicamente la unicidad por evaluación.';

GRANT EXECUTE ON FUNCTION public.fn_asignar_archivo_destacado(UUID) TO authenticated, service_role;

-- =========================================================================
-- FUNCIÓN RPC: fn_completar_onboarding_admin
-- =========================================================================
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

-- =========================================================================
-- TRIGGER DE VALIDACIÓN DE VISIBILIDAD DE ARCHIVOS (INV-FILE-01)
-- =========================================================================
CREATE OR REPLACE FUNCTION public.fn_validar_visibilidad_archivo()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_eval_estado public.estado_evaluacion;
BEGIN
    IF (TG_OP = 'INSERT' AND NEW.estado_visibilidad = 'VISIBLE'::public.estado_visibilidad_archivo)
       OR (TG_OP = 'UPDATE' AND OLD.estado_visibilidad IS DISTINCT FROM NEW.estado_visibilidad
           AND NEW.estado_visibilidad = 'VISIBLE'::public.estado_visibilidad_archivo) THEN
        SELECT estado INTO v_eval_estado
        FROM public.tabla_evaluacion
        WHERE id = NEW.ref_evaluacion;

        IF v_eval_estado = 'OCULTO'::public.estado_evaluacion THEN
            RAISE EXCEPTION 'No es posible publicar un archivo como VISIBLE mientras la evaluación asociada esté OCULTO.';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.fn_validar_visibilidad_archivo() IS
'Impide insertar o transicionar un archivo a VISIBLE mientras su evaluación asociada se encuentre en estado OCULTO, permitiendo editar metadatos de archivos ya visibles.';

DROP TRIGGER IF EXISTS trg_validar_visibilidad_archivo ON public.tabla_archivo;
CREATE TRIGGER trg_validar_visibilidad_archivo
    BEFORE INSERT OR UPDATE ON public.tabla_archivo
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_validar_visibilidad_archivo();

-- =========================================================================
-- TABLA DE CONTROL DE MIGRACIONES (_schema_migrations)
-- =========================================================================
CREATE TABLE IF NOT EXISTS public._schema_migrations (
    id SERIAL PRIMARY KEY,
    version VARCHAR(255) NOT NULL UNIQUE,
    applied_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);






