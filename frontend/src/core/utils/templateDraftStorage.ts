import type { DocumentoPlantillaJSON } from '@core/types/template.types';

const STORAGE_PREFIX = 'smarteval_tpl_draft';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export interface TemplateDraftPayload {
    evalId: string;
    archivoId?: string;
    titulo: string;
    documento: DocumentoPlantillaJSON;
    timestamp: number;
}

const getStorageKey = (evalId: string, archivoId?: string): string => {
    return `${STORAGE_PREFIX}_${evalId}_${archivoId || 'new'}`;
};

/**
 * Guarda un borrador en LocalStorage de forma segura con timestamp.
 */
export const saveLocalDraft = (
    evalId: string,
    archivoId: string | undefined,
    data: { titulo: string; documento: DocumentoPlantillaJSON }
): boolean => {
    if (typeof window === 'undefined' || !window.localStorage) return false;

    try {
        const key = getStorageKey(evalId, archivoId);
        const payload: TemplateDraftPayload = {
            evalId,
            archivoId,
            titulo: data.titulo,
            documento: data.documento,
            timestamp: Date.now(),
        };
        localStorage.setItem(key, JSON.stringify(payload));
        return true;
    } catch (err) {
        console.warn('No se pudo guardar el borrador local en LocalStorage:', err);
        return false;
    }
};

/**
 * Obtiene el borrador local si existe y no ha expirado (7 días).
 */
export const getLocalDraft = (
    evalId: string,
    archivoId?: string
): TemplateDraftPayload | null => {
    if (typeof window === 'undefined' || !window.localStorage) return null;

    try {
        const key = getStorageKey(evalId, archivoId);
        const item = localStorage.getItem(key);
        if (!item) return null;

        const parsed: TemplateDraftPayload = JSON.parse(item);

        // Validar expiración de 7 días
        if (Date.now() - parsed.timestamp > SEVEN_DAYS_MS) {
            localStorage.removeItem(key);
            return null;
        }

        return parsed;
    } catch (err) {
        console.warn('Error al leer borrador local:', err);
        return null;
    }
};

/**
 * Elimina el borrador de LocalStorage al guardar o descartar.
 */
export const clearLocalDraft = (evalId: string, archivoId?: string): void => {
    if (typeof window === 'undefined' || !window.localStorage) return;

    try {
        const key = getStorageKey(evalId, archivoId);
        localStorage.removeItem(key);
    } catch (err) {
        console.warn('Error al limpiar borrador local:', err);
    }
};

/**
 * Formatea el tiempo transcurrido desde el timestamp para mostrar al docente.
 */
export const formatDraftAge = (timestamp: number): string => {
    const diffMs = Date.now() - timestamp;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHours = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMin < 1) return 'hace un momento';
    if (diffMin < 60) return `hace ${diffMin} min`;
    if (diffHours < 24) return `hace ${diffHours} ${diffHours === 1 ? 'hora' : 'horas'}`;
    return `hace ${diffDays} ${diffDays === 1 ? 'día' : 'días'}`;
};
