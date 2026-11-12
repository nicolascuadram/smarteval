import type {
    Archivo,
    OrigenDocumento,
    TipoDocumentoAcademico,
    TipoEvaluacion,
} from '@core/types/database.types';

/**
 * Formatea una fecha ISO a una representación relativa amigable en español
 * (e.g. "Hace un momento", "Hace 5 min", "Hace 2 h", "Ayer", "Hace 3 días" o fecha local).
 */
export function formatRelativeTime(dateString: string): string {
    if (!dateString) return '';
    try {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return '';

        const now = new Date();
        const diffSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

        if (diffSeconds < 60) return 'Hace un momento';
        const diffMinutes = Math.floor(diffSeconds / 60);
        if (diffMinutes < 60) return `Hace ${diffMinutes} min`;
        const diffHours = Math.floor(diffMinutes / 60);
        if (diffHours < 24) return `Hace ${diffHours} h`;
        const diffDays = Math.floor(diffHours / 24);
        if (diffDays === 1) return 'Ayer';
        if (diffDays < 7) return `Hace ${diffDays} días`;

        return date.toLocaleDateString('es-CL', {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
        });
    } catch {
        return '';
    }
}

/**
 * Formatea una fecha ISO a formato chileno estándar DD/MM/AAAA.
 */
export function formatFecha(isoString: string): string {
    if (!isoString) return '-';
    try {
        const d = new Date(isoString);
        if (isNaN(d.getTime())) return '-';
        return d.toLocaleDateString('es-CL', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        });
    } catch {
        return '-';
    }
}

/**
 * Mapeo descriptivo para tipos de documentos académicos.
 * Soporta variante resumida (por defecto) o detallada (con subtítulos pedagógicos).
 */
export function formatTipoDoc(
    tipo: TipoDocumentoAcademico | string,
    detailed = false
): string {
    if (!tipo) return '';

    if (detailed) {
        const detailedMap: Record<string, string> = {
            DOCUMENTO: 'Documento de Evaluación',
            INSTRUMENTO: 'Instrumento / Rúbrica',
            APOYO: 'Material de Apoyo',
        };
        return detailedMap[tipo] || tipo;
    }

    const map: Record<string, string> = {
        DOCUMENTO: 'Documento',
        INSTRUMENTO: 'Instrumento',
        APOYO: 'Apoyo',
    };
    return map[tipo] || tipo;
}

/**
 * Mapeo legible para el origen de creación de un documento.
 */
export function formatOrigen(origen: OrigenDocumento | string): string {
    if (!origen) return '';

    const map: Record<string, string> = {
        SUBIDO: 'Subido',
        MANUAL: 'Subido',
        PLANTILLA: 'Plantilla',
        IA: 'IA',
    };
    return map[origen] || origen;
}

/**
 * Mapeo legible para los tipos de evaluación académica y artefactos de IA.
 */
export function formatTipoEvaluacion(tipo: TipoEvaluacion | string): string {
    if (!tipo) return '';

    const map: Record<string, string> = {
        PRUEBA: 'Prueba',
        LABORATORIO: 'Laboratorio',
        TAREA: 'Tarea',
        PROYECTO: 'Proyecto',
        QUIZ: 'Quiz',
        RUBRICA: 'Rúbrica',
        PAUTA_COTEJO: 'Pauta de Cotejo',
        SOLUCIONARIO: 'Solucionario',
        OTRO: 'Otro',
    };
    return map[tipo] || tipo;
}

/**
 * Calcula el estado efectivo de visibilidad de un archivo.
 */
export function getFileEstado(
    file: Pick<Archivo, 'estado_visibilidad' | 'fecha_disponibilidad'>
): 'Visible' | 'Oculto' | 'Programado' {
    const estadoVisibilidad =
        file.estado_visibilidad || (file.fecha_disponibilidad ? 'PROGRAMADO' : 'VISIBLE');

    if (estadoVisibilidad === 'OCULTO') return 'Oculto';
    if (estadoVisibilidad === 'PROGRAMADO') {
        if (file.fecha_disponibilidad && Date.now() < new Date(file.fecha_disponibilidad).getTime()) {
            return 'Programado';
        }
        return 'Visible';
    }

    return 'Visible';
}

/**
 * Formatea la disponibilidad de un archivo según su estado de visibilidad o fecha programada.
 */
export function formatDisponibilidad(
    file: Pick<Archivo, 'estado_visibilidad' | 'fecha_disponibilidad'>
): string {
    const estadoVisibilidad =
        file.estado_visibilidad || (file.fecha_disponibilidad ? 'PROGRAMADO' : 'VISIBLE');

    if (estadoVisibilidad === 'OCULTO') return 'Privado (Oculto)';
    if (estadoVisibilidad === 'VISIBLE') return 'Inmediata';

    if (estadoVisibilidad === 'PROGRAMADO' && file.fecha_disponibilidad) {
        const d = new Date(file.fecha_disponibilidad);
        if (isNaN(d.getTime())) return '-';

        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = String(d.getFullYear()).slice(2);
        const hours = String(d.getHours()).padStart(2, '0');
        const minutes = String(d.getMinutes()).padStart(2, '0');

        return `${day}/${month}/${year} ${hours}:${minutes}`;
    }

    return '-';
}
