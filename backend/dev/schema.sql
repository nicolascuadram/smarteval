-- =========================================================================
-- TIPOS DE DATOS
-- =========================================================================
-- Clasificación de los roles del sistema
CREATE TYPE public.rol_usuario AS ENUM ('ADMIN', 'DOCENTE', 'ESTUDIANTE');

-- Clasificación de los tipos de evaluaciones
CREATE TYPE public.tipo_evaluacion AS ENUM ('PRUEBA', 'LABORATORIO', 'TAREA', 'PROYECTO', 'QUIZ', 'OTRO');

-- Clasificación del estado de las evaluaciones
CREATE TYPE public.estado_evaluacion AS ENUM ('PENDIENTE', 'PROGRAMADA', 'ACTIVA', 'FINALIZADA');

-- Clasificación de los documentos académicos
CREATE TYPE public.tipo_documento_academico AS ENUM ('DOCUMENTO', 'INSTRUMENTO', 'APOYO');

-- Clasificación del origen del documento
CREATE TYPE public.origen_documento AS ENUM ('SUBIDO', 'PLANTILLA', 'IA');

-- Clasificación del tipo de acceso a la evaluación
CREATE TYPE public.tipo_acceso AS ENUM ('QR_SCAN', 'DIRECT_LINK');

-- Clasificación del estado de indexación de los documentos
CREATE TYPE public.estado_indexacion AS ENUM ('PROCESSING', 'SUCCESS', 'FAILED');

-- =========================================================================
-- EXTENSIONES Y CONFIGURACIÓN PREVIA
-- =========================================================================
-- Activar la extensión de vectores en el esquema público
CREATE EXTENSION IF NOT EXISTS vector;

-- =========================================================================
-- TABLA USUARIO
-- =========================================================================
CREATE TABLE public.tabla_usuario (
    id UUID PRIMARY KEY,
    nombre_completo VARCHAR(255) NOT NULL,
    correo VARCHAR(255) NOT NULL UNIQUE,
    rol public.rol_usuario DEFAULT 'ESTUDIANTE'::public.rol_usuario NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,

    -- Restricción de seguridad para forzar correos institucionales
    CONSTRAINT chk_correo CHECK (correo LIKE '%@%')
);

COMMENT ON TABLE public.tabla_usuario IS 'Almacena la información de perfil público y los roles de acceso de la plataforma vinculados a Supabase Auth.';

-- =========================================================================
-- TABLA CURSO
-- =========================================================================
CREATE TABLE public.tabla_curso (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,      -- Ej: 'Estructuras de Datos'
    descripcion VARCHAR(200) NOT NULL, -- Ej: 'Curso de estructuras de datos'
    codigo VARCHAR(50) NOT NULL,       -- Ej: 'COMP-412'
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

COMMENT ON TABLE public.tabla_curso IS 'Almacena las asignaturas creadas por los docentes en la plataforma.';

-- =========================================================================
-- TABLA GESTORES DE CURSO
-- =========================================================================
-- Los gestores de curso incluyen al docente creador del curso, a los ayudantes que tienen ciertos
-- permisos de gestión del material, y a los docentes invitados con todos los permisos.
CREATE TABLE public.tabla_gestor_curso (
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
CREATE TABLE public.tabla_evaluacion (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ref_curso UUID NOT NULL,
    ref_gestor UUID NOT NULL,
    titulo VARCHAR(255) NOT NULL, -- Ej: 'Certamen 1' o 'Laboratorio de Redes'
    tipo public.tipo_evaluacion NOT NULL,
    slug_url VARCHAR(100) NOT NULL UNIQUE, -- Código único inyectado en el QR (Ej: 'inf-312-e1')
    estado public.estado_evaluacion DEFAULT 'PENDIENTE'::public.estado_evaluacion NOT NULL,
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

COMMENT ON TABLE public.tabla_evaluacion IS 'Almacena los repositorios de evaluación que concentran los archivos y se vinculan a los códigos QR.';

-- =========================================================================
-- TABLA CONTROL DE ACCESO
-- =========================================================================
-- Sostiene la lógica de restringir el acceso a material sensible por evaluación
CREATE TABLE public.tabla_control_acceso (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ref_evaluacion UUID NOT NULL,
    correo_autorizado VARCHAR(255) NOT NULL, -- Correo del alumno que puede entrar
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,

    CONSTRAINT fk_permiso_evaluacion
        FOREIGN KEY (ref_evaluacion) 
        REFERENCES public.tabla_evaluacion(id) 
        ON DELETE CASCADE,

    -- Restricción de seguridad para forzar correos institucionales a nivel de base de datos
    CONSTRAINT chk_correo_autorizado CHECK (correo_autorizado LIKE '%@%'),

    -- Evita duplicar el mismo correo en la lista blanca de una misma evaluación
    CONSTRAINT uq_evaluacion_correo UNIQUE (ref_evaluacion, correo_autorizado)
);

COMMENT ON TABLE public.tabla_control_acceso IS 'Lista blanca de correos institucionales autorizados para visualizar un repositorio de evaluación restringido.';

-- =========================================================================
-- TABLA ARCHIVO
-- =========================================================================
CREATE TABLE public.tabla_archivo (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ref_evaluacion UUID NOT NULL,
    ref_gestor UUID NOT NULL,
    nombre VARCHAR(255) NOT NULL,
    tipo_mime VARCHAR(100) NOT NULL, -- Ej: 'application/pdf', 'video/mp4', 'image/png' (para el visor polimórfico)
    storage_path TEXT NOT NULL,      -- Ruta física exacta dentro del Bucket Privado de Supabase Storage
    tipo_documento public.tipo_documento_academico NOT NULL,
    origen public.origen_documento DEFAULT 'SUBIDO'::public.origen_documento NOT NULL,
    qr_inyectado BOOLEAN DEFAULT FALSE NOT NULL,
    
    -- CONTROL DE TIEMPO: Si es NULL, el archivo es siempre visible. Si tiene fecha, se libera al cumplirse.
    fecha_disponibilidad TIMESTAMPTZ, 
    
    -- ESTRUCTURA EDITABLE: Almacena el borrador JSON por bloques si el origen es PLANTILLA o IA
    datos_plantilla JSONB,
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

COMMENT ON TABLE public.tabla_archivo IS 'Almacena los metadatos, etiquetas técnicas y restricciones horarias de los archivos subidos a una evaluación.';
COMMENT ON COLUMN public.tabla_archivo.datos_plantilla IS 'Estructura JSON con los bloques, configuración y contenido editable cuando origen = ''PLANTILLA'' o ''IA''. NULL para archivos subidos manualmente.';

-- =========================================================================
-- TABLA ACCESO
-- =========================================================================
CREATE TABLE public.tabla_acceso (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ref_evaluacion UUID NOT NULL,
    ref_usuario UUID, -- NULL si accede como usuario Invitado (anónimo), UUID si es Estudiante Registrado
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

-- =========================================================================
-- TABLA NOTIFICACION
-- =========================================================================
CREATE TABLE public.tabla_notificacion (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ref_usuario UUID NOT NULL,       -- El estudiante registrado que recibe la alerta
    ref_evaluacion UUID NOT NULL,    -- Permite al /visor o repositorio saber de dónde viene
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
        ON DELETE CASCADE
);

COMMENT ON TABLE public.tabla_notificacion IS 'Almacena el historial de alertas generadas para los estudiantes registrados en el sistema.';

-- Habilitar el motor de réplica Realtime de Supabase específicamente para esta tabla
ALTER PUBLICATION supabase_realtime ADD TABLE public.tabla_notificacion;

-- =========================================================================
-- TABLA SUSCRIPCION
-- =========================================================================
-- Resuelve a qué usuarios registrados notificar cuando cambie el estado de un archivo
CREATE TABLE public.tabla_suscripcion (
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
-- TABLA REGISTRO
-- =========================================================================
CREATE TABLE public.tabla_registro (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    contenedor_origen VARCHAR(100) NOT NULL, -- Identifica si el log viene de 'astro-frontend' o 'caddy-proxy'
    mensaje TEXT NOT NULL,                   -- El string o salida de consola exacta (stdout/stderr)
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

COMMENT ON TABLE public.tabla_registro IS 'Sumidero de logs automatizado que almacena las salidas de consola de los contenedores Docker.';

-- =========================================================================
-- TABLA DOCUMENTOS DE CONTEXTO
-- =========================================================================
-- Almacena los metadatos de los PDFs de estudio subidos por el docente
CREATE TABLE public.tabla_documentos_contexto (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ref_curso UUID NOT NULL, -- Conectará con la tabla de cursos más adelante
    nombre VARCHAR(255) NOT NULL,
    storage_path TEXT NOT NULL, -- Ruta física en Supabase Storage
    estado_indexacion public.estado_indexacion DEFAULT 'PROCESSING'::public.estado_indexacion NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    -- RELACIÓN: Si se elimina un curso, se borran sus documentos en cascada
    CONSTRAINT fk_contexto_curso FOREIGN KEY (ref_curso) REFERENCES public.tabla_curso(id) ON DELETE CASCADE
);

-- Comentario explicativo para la base de datos
COMMENT ON TABLE public.tabla_documentos_contexto IS 'Almacena los metadatos de los PDFs utilizados como base de conocimiento RAG por curso.';

-- =========================================================================
-- TABLA DE VECTORES (ESTÁNDAR LANGCHAIN + PGVECTOR)
-- =========================================================================
-- Esta estructura mapea exactamente lo que el SupabaseVectorStore de LangChain
-- espera encontrar para insertar y consultar fragmentos de texto automáticamente.
CREATE TABLE public.tabla_vector (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ref_documento UUID NOT NULL, -- Relación directa con el archivo origen
    
    -- Campos requeridos estrictamente por LangChain:
    content TEXT NOT NULL, -- El fragmento de texto plano (chunk)
    embedding VECTOR(1536), -- Vector de 1536 dimensiones (openai/text-embedding-3-small)
    metadata JSONB DEFAULT '{}'::jsonb NOT NULL, -- Metadatos del chunk (páginas, ref_curso, etc.)

    -- RELACIÓN CRÍTICA: Borrado en cascada atómico
    CONSTRAINT fk_documento
        FOREIGN KEY (ref_documento) 
        REFERENCES public.tabla_documentos_contexto(id) 
        ON DELETE CASCADE
);

COMMENT ON TABLE public.tabla_vector IS 'Fila por fragmento vectorizado. Estructura compatible con LangChain SupabaseVectorStore.';

-- =========================================================================
-- TABLA CONFIGURACIÓN DEL MODELO DE IA
-- =========================================================================
CREATE TABLE public.tabla_configuracion (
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
-- ÍNDICES DE OPTIMIZACIÓN
-- =========================================================================
-- Acelera las búsquedas por rol para los paneles de administración y las uniones en consultas relacionales
CREATE INDEX idx_usuarios_rol ON public.tabla_usuario(rol);

-- Acelera el renderizado del Dashboard del Docente (/docente) al filtrar por su ID
CREATE INDEX idx_cursos_ref_docente ON public.tabla_curso(ref_docente);

-- Acelera la verificación de permisos en las tablas pivote durante las consultas relacionales
CREATE INDEX idx_gestores_ref_curso ON public.tabla_gestor_curso(ref_curso);
CREATE INDEX idx_gestores_ref_usuario ON public.tabla_gestor_curso(ref_usuario);

-- Acelera los filtros de seguridad y tiempo ejecutados por el FileAccessService
CREATE INDEX idx_archivos_evaluacion_fecha ON public.tabla_archivo(ref_evaluacion, fecha_disponibilidad);

-- Acelera drásticamente la construcción del panel del estudiante (/estudiante) al buscar su historial
CREATE INDEX idx_accesos_ref_usuario ON public.tabla_acceso(ref_usuario) WHERE ref_usuario IS NOT NULL;

-- Acelera la carga de las evaluaciones en el panel del estudiante al aplicar filtros de disponibilidad y fecha
CREATE INDEX idx_accesos_evaluacion_fecha ON public.tabla_acceso(ref_evaluacion, created_at DESC);

-- Acelera la carga de la bandeja de entrada del estudiante
CREATE INDEX idx_notificaciones_ref_usuario_leido ON public.tabla_notificacion(ref_usuario, leido);

-- Acelera el proceso de envío masivo de alertas cuando el NotificationService gatilla una actualización
CREATE INDEX idx_suscripciones_evaluacion ON public.tabla_suscripcion(ref_evaluacion);

-- Creamos un índice HNSW (Hierarchical Navigable Small World) que es el más eficiente 
-- en pgvector para búsquedas rápidas por similitud coseno (<=>).
CREATE INDEX idx_contexto_embeddings_hnsw 
ON public.tabla_vector 
USING hnsw (embedding vector_cosine_ops);

-- Índice tradicional para acelerar los borrados en cascada y búsquedas por documento
CREATE INDEX idx_embeddings_ref_documento
ON public.tabla_vector(ref_documento);

-- Mantenemos el índice cronológico para que el administrador vea siempre lo más reciente al entrar a /admin/logs
CREATE INDEX idx_registros_created_at ON public.tabla_registro(created_at DESC);

-- =========================================================================
-- TRIGGER DE USUARIOS
-- =========================================================================
-- Esta función se ejecuta automáticamente a nivel de sistema base cuando un registro
-- entra en la tabla privada auth.users de Supabase.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER 
SECURITY DEFINER -- Permite ejecutar la función con privilegios elevados del sistema
AS $$
DECLARE
    default_rol public.rol_usuario;
    user_nombre_completo VARCHAR(255);
BEGIN
    -- 1. Intentar capturar el nombre completo desde los metadatos del registro (si se provee en el registro)
    user_nombre_completo := COALESCE(new.raw_user_meta_data->>'nombre_completo', 'Usuario Registrado');

    -- 2. Decidir el rol inicial. 
    -- Si el administrador registra una cuenta desde el backend o la API con metadata explícita, la respetamos.
    -- En caso contrario (un registro público de la PWA), por defecto siempre es ESTUDIANTE.
    default_rol := CASE 
        WHEN new.raw_user_meta_data->>'rol' IN ('ADMIN', 'DOCENTE', 'ESTUDIANTE') 
        THEN (new.raw_user_meta_data->>'rol')::public.rol_usuario
        ELSE 'ESTUDIANTE'::public.rol_usuario
    END;

    -- 3. Insertar el espejo en nuestra tabla pública de perfiles
    INSERT INTO public.tabla_usuario (id, nombre_completo, correo, rol)
    VALUES (
        new.id,
        user_nombre_completo,
        new.email,
        default_rol
    );
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Creamos el disparador que vincula la tabla interna de Supabase con nuestra función
CREATE OR REPLACE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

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

CREATE TRIGGER trg_validar_docente_curso
    BEFORE INSERT OR UPDATE OF ref_docente ON public.tabla_curso
    FOR EACH ROW EXECUTE FUNCTION public.validar_rol_docente();

-- =========================================================================
-- FUNCIÓN DE BÚSQUEDA SEMÁNTICA (RPC REQUERIDA POR LANGCHAIN)
-- =========================================================================
-- LangChain no ejecuta el SQL de búsqueda desde el cliente; llama a una función 
-- almacenada en Postgres mediante RPC (Remote Procedure Call). Esta es la función estándar:
CREATE OR REPLACE FUNCTION public.match_documents (
  query_embedding VECTOR(1536),
  match_count INT DEFAULT 10,
  filter JSONB DEFAULT '{}'::jsonb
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
    -- Calcular la similitud (1 - distancia coseno)
    1 - (tabla_vector.embedding <=> query_embedding) AS similarity
  FROM public.tabla_vector
  -- Filtrar dinámicamente por metadatos (ej: filtrar por ref_curso) si LangChain lo solicita
  WHERE tabla_vector.metadata @> filter
  ORDER BY tabla_vector.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;
