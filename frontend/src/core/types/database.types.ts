export type RolUsuario = 'ADMIN' | 'DOCENTE' | 'ESTUDIANTE';

export type TipoEvaluacion =
    | 'PRUEBA'
    | 'LABORATORIO'
    | 'TAREA'
    | 'PROYECTO'
    | 'QUIZ'
    | 'OTRO';

export type EstadoEvaluacion =
    | 'OCULTO'
    | 'VISIBLE';

export type EstadoVisibilidadArchivo = 'OCULTO' | 'VISIBLE' | 'PROGRAMADO';

export type NotificationEventType =
    | 'MATERIAL_PUBLICADO'
    | 'PAUTA_PUBLICADA'
    | 'EVALUACION_INICIADA'
    | 'FECHA_LIMITE_ACTUALIZADA'
    | 'RECORDATORIO_24H'
    | 'RECORDATORIO_1H'
    | 'FEEDBACK_LISTO'
    | 'AVISO_DOCENTE'
    | 'IA_GENERACION_COMPLETA'
    | 'IA_GENERACION_ERROR'
    | 'GESTOR_ASIGNADO';

export type TipoDocumentoAcademico =
    | 'DOCUMENTO'
    | 'INSTRUMENTO'
    | 'APOYO';

export type OrigenDocumento =
    | 'SUBIDO'
    | 'PLANTILLA'
    | 'IA'
    | 'MANUAL';

export type TipoAcceso =
    | 'QR_SCAN'
    | 'DIRECT_LINK';

export type EstadoIndexacion =
    | 'NOT_INDEXED'
    | 'PROCESSING'
    | 'SUCCESS'
    | 'FAILED';

export type QrCornerPosition =
    | 'TOP_RIGHT'
    | 'TOP_LEFT'
    | 'BOTTOM_RIGHT'
    | 'BOTTOM_LEFT';

export interface Usuario {
    id: string;
    nombre_completo: string;
    correo: string;
    rol: RolUsuario;
    requiere_cambio_clave?: boolean;
    created_at: string;
    updated_at: string;
}

export interface Curso {
    id: string;
    nombre: string;
    descripcion: string;
    codigo?: string | null;
    periodo: string;
    ref_docente: string;
    created_at: string;
    updated_at: string;
    // Relaciones
    docente?: Usuario;
    evaluaciones_count?: number;
}

export interface GestorCurso {
    id: string;
    ref_usuario: string;
    ref_curso: string;
    usuario?: Usuario;
    curso?: Curso;
}

export interface Evaluacion {
    id: string;
    ref_curso: string;
    ref_gestor: string;
    titulo: string;
    tipo: TipoEvaluacion;
    slug_url: string;
    estado: EstadoEvaluacion;
    created_at: string;
    updated_at: string;
    // Relaciones
    gestor?: Usuario;
    curso?: Curso;
    archivos_count?: number;
}

export interface Archivo {
    id: string;
    ref_evaluacion: string;
    ref_gestor: string;
    nombre: string;
    tipo_mime: string;
    storage_path: string;
    tipo_documento: TipoDocumentoAcademico;
    origen: OrigenDocumento;
    qr_inyectado: boolean;
    fecha_disponibilidad: string | null;
    estado_visibilidad: EstadoVisibilidadArchivo;
    es_destacado?: boolean;
    datos_plantilla?: any | null;
    es_contexto_ia: boolean;
    estado_indexacion: EstadoIndexacion;
    chunks_count?: number;
    created_at: string;
    updated_at: string;
    // Relaciones
    gestor?: Usuario;
}

export interface Acceso {
    id: string;
    ref_evaluacion: string;
    ref_usuario?: string | null;
    tipo_acceso: TipoAcceso;
    created_at: string;
    // Relaciones
    evaluacion?: Evaluacion;
    usuario?: Usuario;
}

export interface CourseHealthMetrics {
    totalEvaluations: number;
    visibleEvaluations: number;
    hiddenEvaluations: number;
    totalAccessCount: number;
    qrAccessCount: number;
    directAccessCount: number;
    studentsEnrolledCount: number;
    hasTeachingAssistant: boolean;
    isPublic: boolean;
}

export interface EvaluationPedagogicalHealth {
    officialDocument: Archivo | null;
    officialInstrument: Archivo | null;
    supportFilesCount: number;
    hasDocument: boolean;
    hasInstrument: boolean;
}

export interface Notificacion {
    id: string;
    ref_usuario: string;
    ref_evaluacion?: string | null;
    ref_curso?: string | null;
    ref_emisor?: string | null;
    tipo_evento: NotificationEventType | string;
    url_destino: string;
    metadata?: Record<string, any>;
    titulo: string;
    mensaje: string;
    leido: boolean;
    created_at: string;
    updated_at: string;
    // Relaciones
    evaluacion?: Evaluacion;
}

export interface RecentEvaluationItem {
    evaluacion: Evaluacion;
    ultimo_acceso: string;
    tipo_acceso: TipoAcceso;
    total_accesos?: number;
}

export interface ControlAccesoCurso {
    id: string;
    ref_curso: string;
    correo_autorizado: string;
    created_at: string;
    updated_at: string;
    // Usuario registrado en el sistema si ya existe en tabla_usuario
    usuario?: Usuario | null;
}

export interface StudentCourseItem extends Curso {
    is_ayudante?: boolean;
    es_restringido?: boolean;
    autorizado_por_lista?: boolean;
    ultima_interaccion?: string;
    evaluaciones?: Evaluacion[];
}

export interface CreateCourseDTO {
    nombre: string;
    descripcion: string;
    codigo?: string | null;
    periodo: string;
    ref_docente: string;
}

export interface UpdateCourseDTO {
    nombre?: string;
    descripcion?: string;
    codigo?: string | null;
    periodo?: string;
}

export interface CreateEvaluationDTO {
    ref_curso: string;
    ref_gestor: string;
    titulo: string;
    tipo: TipoEvaluacion;
    slug_url?: string;
    estado?: EstadoEvaluacion;
}

export interface UpdateEvaluationDTO {
    titulo?: string;
    tipo?: TipoEvaluacion;
    estado?: EstadoEvaluacion;
    slug_url?: string;
}

export interface UploadFileDTO {
    ref_evaluacion: string;
    ref_gestor: string;
    nombre: string;
    tipo_mime: string;
    storage_path: string;
    tipo_documento: TipoDocumentoAcademico;
    origen?: OrigenDocumento;
    qr_inyectado?: boolean;
    fecha_disponibilidad?: string | null;
    estado_visibilidad?: EstadoVisibilidadArchivo;
    es_contexto_ia?: boolean;
    estado_indexacion?: EstadoIndexacion;
}

export interface UpdateFileDTO {
    nombre?: string;
    tipo_documento?: TipoDocumentoAcademico;
    fecha_disponibilidad?: string | null;
    estado_visibilidad?: EstadoVisibilidadArchivo;
    es_destacado?: boolean;
    qr_inyectado?: boolean;
    es_contexto_ia?: boolean;
    estado_indexacion?: EstadoIndexacion;
}

export interface ModeloLlmInfo {
    id: string;
    nombre: string;
    es_defecto: boolean;
    es_gratuito?: boolean;
    descripcion?: string;
}

export interface ConfiguracionIA {
    id: number;
    has_api_key: boolean;
    openrouter_api_key_masked?: string;
    modelo_embedding: string;
    dimension_embedding: number;
    modelo_vlm: string;
    modelo_llm_defecto: string;
    modelos_llm_disponibles: ModeloLlmInfo[];
    updated_at?: string;
}

export interface OpenRouterCatalogModel {
    id: string;
    name: string;
    description: string;
    context_length: number;
    is_free: boolean;
    is_embedding: boolean;
    is_vision?: boolean;
    is_multimodal: boolean;
    pricing?: {
        prompt: number;
        completion: number;
    };
}

export interface ValidateKeyResponse {
    valid: boolean;
    label?: string;
    usage?: number;
    limit?: number | null;
    is_free_tier?: boolean;
    rate_limit?: {
        requests?: number;
        interval?: string;
    };
    message?: string;
}

export interface ProbeEmbeddingResponse {
    model_id: string;
    detected_dimension: number;
    current_db_dimension: number;
    is_compatible: boolean;
    source?: string;
    warning?: string;
}
