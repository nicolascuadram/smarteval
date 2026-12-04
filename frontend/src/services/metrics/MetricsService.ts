import { supabase } from '../../utils/supabase';

export interface DocenteKPIs {
    totalCursos: number;
    totalEvaluaciones: number;
    totalMateriales: number;
    totalAccesos: number;
    totalEstudiantesEnrolados: number;
}

export interface OrigenDocumentosStats {
    ia: number;
    plantilla: number;
    subido: number;
    manuales: number;
    porcentajeIA: number;
    porcentajePlantilla: number;
    porcentajeSubido: number;
    porcentajeManuales: number;
}

export interface VisibilidadStats {
    visibles: number;
    ocultos: number;
    programados: number;
}

export interface AccesosStats {
    total: number;
    qrScan: number;
    directLink: number;
    estudiantesIdentificados: number;
    estudiantesAnonimos: number;
}

export interface EvaluacionRankingItem {
    id: string;
    titulo: string;
    cursoNombre: string;
    tipo: string;
    totalAccesos: number;
    qrAccesos: number;
}

export interface DocenteMetricsDTO {
    kpis: DocenteKPIs;
    origenes: OrigenDocumentosStats;
    visibilidad: VisibilidadStats;
    accesos: AccesosStats;
    rankingEvaluaciones: EvaluacionRankingItem[];
    cursosDisponibles: { id: string; nombre: string; codigo: string }[];
}

export interface AdminKPIs {
    totalUsuarios: number;
    totalEstudiantes: number;
    totalDocentesActivos: number;
    totalDocentesPendientes: number;
    totalAdministradores: number;
    totalCursos: number;
    totalEvaluaciones: number;
    totalMateriales: number;
    totalAccesosGlobales: number;
    totalFragmentosVectoriales: number;
}

export interface TopDocenteItem {
    id: string;
    nombreCompleto: string;
    correo: string;
    cursosCount: number;
    evaluacionesCount: number;
    materialesCount: number;
}

export interface AdminMetricsDTO {
    kpis: AdminKPIs;
    origenesGlobales: OrigenDocumentosStats;
    accesosGlobales: AccesosStats;
    topDocentes: TopDocenteItem[];
}

export class MetricsService {
    /**
     * Obtiene las métricas del docente autenticado.
     * Opcionalmente filtra por un curso específico vía `courseId`.
     */
    static async getDocenteMetrics(courseId?: string): Promise<DocenteMetricsDTO> {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;

        const query = courseId && courseId !== 'todos' ? `?cursoId=${encodeURIComponent(courseId)}` : '';
        const response = await fetch(`/api/docente/metricas${query}`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
        });

        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.error || 'Error al obtener métricas docentes.');
        }

        const data = await response.json();
        return data as DocenteMetricsDTO;
    }

    /**
     * Obtiene las métricas globales institucionales para el Administrador.
     */
    static async getAdminMetrics(): Promise<AdminMetricsDTO> {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;

        const response = await fetch('/api/admin/metricas', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
        });

        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.error || 'Error al obtener métricas del administrador.');
        }

        const data = await response.json();
        return data as AdminMetricsDTO;
    }
}
