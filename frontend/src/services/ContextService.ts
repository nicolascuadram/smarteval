export interface StatusResponse {
    archivo_id: string;
    nombre?: string;
    estado_indexacion: string;
    es_contexto_ia?: boolean;
    chunks_count: number;
}

export class ContextService {
    /**
     * Gatilla la indexación asíncrona de un archivo como contexto de IA para la evaluación.
     */
    static async indexFile(archivoId: string, refEvaluacion: string): Promise<void> {
        const response = await fetch('/api/context/index', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                archivo_id: archivoId,
                ref_evaluacion: refEvaluacion,
            }),
        });

        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.message || errData.error || errData.detail || 'Error al iniciar la indexación del archivo.');
        }
    }

    /**
     * Desindexa un archivo, purga sus vectores y reinicia su estado a NOT_INDEXED.
     */
    static async unindexFile(archivoId: string): Promise<void> {
        const response = await fetch(`/api/context/${archivoId}`, {
            method: 'DELETE',
        });

        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.message || errData.error || errData.detail || 'Error al desindexar el archivo.');
        }
    }

    /**
     * Consulta el estado actual de indexación y el total de chunks vectorizados.
     */
    static async getStatus(archivoId: string): Promise<StatusResponse> {
        const response = await fetch(`/api/context/${archivoId}`);
        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.message || errData.detail || 'Error al consultar estado de indexación.');
        }
        return await response.json();
    }
}
