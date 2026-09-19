export type RolUsuario = 'ADMIN' | 'DOCENTE' | 'ESTUDIANTE';

export type TipoEvaluacion =
    | 'PRUEBA'
    | 'LABORATORIO'
    | 'TAREA'
    | 'PROYECTO'
    | 'QUIZ'
    | 'OTRO';

export type EstadoEvaluacion =
    | 'PENDIENTE'
    | 'PROGRAMADA'
    | 'ACTIVA'
    | 'FINALIZADA';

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
    created_at: string;
    updated_at: string;
}

export interface Curso {
    id: string;
    nombre: string;
    descripcion: string;
    codigo: string;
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
    datos_plantilla?: any | null;
    es_contexto_ia: boolean;
    estado_indexacion: EstadoIndexacion;
    created_at: string;
    updated_at: string;
    // Relaciones
    gestor?: Usuario;
}

export interface CreateCourseDTO {
    nombre: string;
    descripcion: string;
    codigo: string;
    periodo: string;
    ref_docente: string;
}

export interface UpdateCourseDTO {
    nombre?: string;
    descripcion?: string;
    codigo?: string;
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
    es_contexto_ia?: boolean;
    estado_indexacion?: EstadoIndexacion;
}

export interface UpdateFileDTO {
    nombre?: string;
    tipo_documento?: TipoDocumentoAcademico;
    fecha_disponibilidad?: string | null;
    qr_inyectado?: boolean;
    es_contexto_ia?: boolean;
    estado_indexacion?: EstadoIndexacion;
}
