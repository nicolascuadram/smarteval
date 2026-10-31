import type {
    ConfiguracionIA,
    ModeloLlmInfo,
    OpenRouterCatalogModel,
    ValidateKeyResponse,
    ProbeEmbeddingResponse,
} from '../../types/database.types';

export class AdminIaService {
    /**
     * Recupera la configuración de IA actual con la API Key enmascarada.
     */
    static async getConfig(): Promise<ConfiguracionIA> {
        const res = await fetch('/api/admin/config-ia');
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.message || err.detail || 'Error al obtener la configuración de IA.');
        }
        return await res.json();
    }

    /**
     * Actualiza los parámetros de configuración de IA.
     */
    static async updateConfig(
        updates: Partial<ConfiguracionIA> & { openrouter_api_key?: string }
    ): Promise<ConfiguracionIA> {
        const res = await fetch('/api/admin/config-ia', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updates),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.message || err.detail || 'Error al actualizar la configuración de IA.');
        }
        return await res.json();
    }

    /**
     * Valida una clave API contra OpenRouter.
     */
    static async validateKey(apiKey?: string): Promise<ValidateKeyResponse> {
        const res = await fetch('/api/admin/config-ia?action=validate-key', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ api_key: apiKey }),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.message || err.detail || 'Error al validar la clave API en OpenRouter.');
        }
        return await res.json();
    }

    /**
     * Obtiene el catálogo de modelos disponibles en OpenRouter.
     * @param forceRefresh Si es true, fuerza la actualización evitando la caché en memoria.
     */
    static async getCatalog(forceRefresh: boolean = false): Promise<{ models: OpenRouterCatalogModel[]; cached: boolean }> {
        const query = forceRefresh ? '?action=catalog&force_refresh=true' : '?action=catalog';
        const res = await fetch(`/api/admin/config-ia${query}`);
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.message || err.detail || 'Error al obtener el catálogo de modelos.');
        }
        return await res.json();
    }

    /**
     * Mide la dimensión real de un modelo de embeddings y valida compatibilidad.
     */
    static async probeEmbedding(modelId: string): Promise<ProbeEmbeddingResponse> {
        const res = await fetch('/api/admin/config-ia?action=probe-embedding', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ model_id: modelId }),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.message || err.detail || 'Error al verificar la dimensión del modelo.');
        }
        return await res.json();
    }

    /**
     * Ajusta la dimensión de tabla_vector en PostgreSQL.
     */
    static async migrateDimension(
        newDimension: number
    ): Promise<{ status: string; new_dimension: number; message: string }> {
        const res = await fetch('/api/admin/config-ia?action=migrate-dimension', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ new_dimension: newDimension }),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.message || err.detail || 'Error al migrar la dimensión en base de datos.');
        }
        return await res.json();
    }

    /**
     * Consulta pública para docentes: obtiene modelos generativos activos y por defecto.
     */
    static async getAvailableModels(): Promise<{ models: ModeloLlmInfo[]; default_model: string }> {
        const res = await fetch('/api/models/available');
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.message || err.detail || 'Error al consultar modelos disponibles.');
        }
        return await res.json();
    }
}
