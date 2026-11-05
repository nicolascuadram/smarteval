import type { TipoPlantilla } from '@core/types/template.types';

/**
 * Nombres base oficiales según la naturaleza del documento o instrumento.
 */
export const NOMBRES_BASE_PLANTILLA: Record<string, string> = {
    PRUEBA: 'Nueva Prueba',
    RUBRICA: 'Nueva Rúbrica',
    PAUTA_COTEJO: 'Nueva Pauta',
    SOLUCIONARIO: 'Nuevo Solucionario',
    CONTROL: 'Nuevo Control',
    LABORATORIO: 'Nuevo Laboratorio',
    PROYECTO: 'Nuevo Proyecto',
    TAREA: 'Nueva Tarea',
};

/**
 * Retorna el nombre base por defecto para un tipo de plantilla dado.
 */
export const obtenerNombreBasePlantilla = (tipo: string): string => {
    return NOMBRES_BASE_PLANTILLA[tipo.toUpperCase()] || 'Nuevo Documento';
};

/**
 * Genera un nombre de plantilla por defecto único dentro de una evaluación,
 * evitando duplicados visuales mediante numeración incremental:
 * Ej: "Nueva Prueba", "Nueva Prueba (2)", "Nueva Prueba (3)", etc.
 *
 * @param tipo Tipo de plantilla ('PRUEBA', 'RUBRICA', 'PAUTA_COTEJO', etc.)
 * @param archivosExistentes Lista de nombres o registros de archivos ya existentes en la evaluación.
 */
export const generarNombrePorDefecto = (
    tipo: string,
    archivosExistentes: (string | { nombre: string })[] = []
): string => {
    const baseTitle = obtenerNombreBasePlantilla(tipo);

    const names = archivosExistentes.map((item) =>
        typeof item === 'string' ? item : item.nombre || ''
    );

    // Conjunto de nombres limpios (sin extensión .pdf y en minúsculas para comparación robusta)
    const cleanNames = new Set(
        names
            .filter(Boolean)
            .map((n) => n.replace(/\.pdf$/i, '').trim().toLowerCase())
    );

    const baseLower = baseTitle.trim().toLowerCase();

    // Si el nombre base no existe aún, se utiliza directamente
    if (!cleanNames.has(baseLower)) {
        return baseTitle;
    }

    // Si ya existe, buscar el menor número (2), (3), etc., disponible
    let counter = 2;
    while (cleanNames.has(`${baseLower} (${counter})`)) {
        counter++;
    }

    return `${baseTitle} (${counter})`;
};
