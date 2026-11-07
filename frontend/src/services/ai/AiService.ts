import type { DocumentoPlantillaJSON } from '../../types/template.types';

export type TipoEvaluacionGenerativa = 'PRUEBA' | 'LABORATORIO' | 'TAREA' | 'PROYECTO';
export type TipoInstrumentoGenerativo = 'RUBRICA' | 'PAUTA_COTEJO' | 'SOLUCIONARIO';

export interface GenerateEvaluationDTO {
    ref_evaluacion: string;
    instrucciones: string;
    tipo_evaluacion?: TipoEvaluacionGenerativa;
    num_preguntas?: number;
    modalidad_preferida?: 'MIXTA' | 'DESARROLLO' | 'SELECCION_MULTIPLE' | 'SUB_INCISOS';
    modelo_override?: string;
    contexto_adicional?: Record<string, unknown>;
    job_id?: string;
    ref_gestor?: string;
    nombre_docente?: string;
    archivos_ids?: string[];
    titulo_documento?: string;
}

export interface GenerateInstrumentDTO {
    ref_evaluacion: string;
    tipo_instrumento: TipoInstrumentoGenerativo;
    prueba_json: Record<string, unknown>;
    ref_archivo_base?: string;
    instrucciones?: string;
    cantidad_columnas?: number;
    modelo_override?: string;
    contexto_adicional?: Record<string, unknown>;
    job_id?: string;
    ref_gestor?: string;
    nombre_docente?: string;
    titulo_documento?: string;
    archivos_ids?: string[];
}

export interface GenerateQueuedResponseDTO {
    success: boolean;
    job_id: string;
    status: string;
    message: string;
    ref_evaluacion?: string;
}

export interface GenerationStepEvent {
    job_id: string;
    pasoActual: number;
    totalPasos: number;
    descripcion: string;
    porcentaje: number;
}

export interface GenerationCompletedEvent {
    job_id: string;
    status: 'COMPLETADO';
    archivo_id: string;
    nombre_archivo: string;
    url_editor: string;
    latencia_segundos?: number;
    tokens?: Record<string, unknown>;
}

export interface GenerationPulseEvent {
    job_id: string;
    descripcion: string;
    porcentaje: number;
    tiempo_transcurrido: number;
}

export interface GenerationErrorEvent {
    job_id: string;
    status: 'ERROR';
    error: string;
}

export interface GenerationCanceledEvent {
    job_id: string;
    status: 'CANCELADO';
    message: string;
}

export interface GenerationEventHandlers {
    onConnected?: (data: { job_id: string; status: string }) => void;
    onStep?: (data: GenerationStepEvent) => void;
    onPulse?: (data: GenerationPulseEvent) => void;
    onCompleted?: (data: GenerationCompletedEvent) => void;
    onError?: (data: GenerationErrorEvent) => void;
    onCanceled?: (data: GenerationCanceledEvent) => void;
}

export interface GenerateResponseDTO {
    success: boolean;
    data: DocumentoPlantillaJSON;
    modelo_utilizado: string;
    latencia_segundos: number;
    tokens: {
        prompt_tokens?: number;
        completion_tokens?: number;
        total_tokens?: number;
    };
    chunks_utilizados?: Array<{
        id: string;
        nombre_archivo: string;
        similarity: number;
        chunk_idx: number;
        content: string;
    }>;
    traza?: Record<string, unknown>;
    archivo_id?: string;
    nombre_archivo?: string;
    error?: string;
}

export class AiService {
    /**
     * Inicia asíncronamente la generación de una evaluación devolviendo 202 con job_id de inmediato.
     */
    static async startEvaluation(params: GenerateEvaluationDTO): Promise<GenerateQueuedResponseDTO> {
        const response = await fetch('/api/generate/evaluation', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(params),
        });

        if (!response.ok && response.status !== 202) {
            const err = await response.json().catch(() => ({}));
            throw new Error(err.detail || err.error || 'Error al iniciar la generación de evaluación.');
        }

        return await response.json();
    }

    /**
     * Inicia asíncronamente la generación de un instrumento devolviendo 202 con job_id de inmediato.
     */
    static async startInstrument(params: GenerateInstrumentDTO): Promise<GenerateQueuedResponseDTO> {
        const response = await fetch('/api/generate/instrument', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(params),
        });

        if (!response.ok && response.status !== 202) {
            const err = await response.json().catch(() => ({}));
            throw new Error(err.detail || err.error || 'Error al iniciar la generación del instrumento.');
        }

        return await response.json();
    }

    /**
     * Cancela un trabajo de generación en segundo plano a través del BFF.
     */
    static async cancelGeneration(jobId: string): Promise<{ success: boolean; status: string; message: string }> {
        const response = await fetch('/api/generate/cancel', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ job_id: jobId }),
        });

        if (!response.ok) {
            const err = await response.json().catch(() => ({}));
            throw new Error(err.error || err.detail || 'Error al solicitar la cancelación de la generación.');
        }

        return await response.json();
    }

    /**
     * Se suscribe al flujo de eventos Server-Sent Events (SSE) para un trabajo de generación en progreso.
     * Retorna una función de limpieza para cancelar la suscripción y cerrar el EventSource.
     */
    static subscribeToJobEvents(jobId: string, handlers: GenerationEventHandlers): () => void {
        const url = `/api/generate/events/${encodeURIComponent(jobId)}`;
        const es = new EventSource(url);
        let isClosed = false;

        const cleanup = () => {
            if (!isClosed) {
                isClosed = true;
                es.close();
            }
        };

        es.addEventListener('connected', (e: MessageEvent) => {
            if (isClosed) return;
            try {
                const data = JSON.parse(e.data);
                handlers.onConnected?.(data);
            } catch (err) {
                console.warn('[AiService] Error al parsear evento connected:', err);
            }
        });

        es.addEventListener('step', (e: MessageEvent) => {
            if (isClosed) return;
            try {
                const data: GenerationStepEvent = JSON.parse(e.data);
                handlers.onStep?.(data);
            } catch (err) {
                console.warn('[AiService] Error al parsear evento step:', err);
            }
        });

        es.addEventListener('pulse', (e: MessageEvent) => {
            if (isClosed) return;
            try {
                const data: GenerationPulseEvent = JSON.parse(e.data);
                handlers.onPulse?.(data);
            } catch (err) {
                console.warn('[AiService] Error al parsear evento pulse:', err);
            }
        });

        es.addEventListener('completed', (e: MessageEvent) => {
            if (isClosed) return;
            try {
                const data: GenerationCompletedEvent = JSON.parse(e.data);
                handlers.onCompleted?.(data);
            } catch (err) {
                console.warn('[AiService] Error al parsear evento completed:', err);
            } finally {
                cleanup();
            }
        });

        es.addEventListener('canceled', (e: MessageEvent) => {
            if (isClosed) return;
            try {
                const data: GenerationCanceledEvent = JSON.parse(e.data);
                handlers.onCanceled?.(data);
            } catch (err) {
                console.warn('[AiService] Error al parsear evento canceled:', err);
            } finally {
                cleanup();
            }
        });

        // Evento 'error' emitido por el backend SSE con payload JSON
        es.addEventListener('error', (e: Event) => {
            if (isClosed) return;
            const messageEvent = e as MessageEvent;
            if (messageEvent.data) {
                try {
                    const data: GenerationErrorEvent = JSON.parse(messageEvent.data);
                    handlers.onError?.(data);
                    cleanup();
                    return;
                } catch {
                    // Si no es JSON legible, continuará al handler onerror
                }
            }
        });

        // Manejo de errores de transporte de red o desconexiones de EventSource
        es.onerror = async () => {
            if (isClosed) return;

            // Consultar silenciosamente el endpoint de status para verificar si el trabajo ya finalizó en el servidor
            try {
                const res = await fetch(`/api/generate/status?job_id=${encodeURIComponent(jobId)}`);
                if (res.ok) {
                    const statusData = await res.json();
                    if (statusData.status === 'COMPLETADO' && statusData.archivo_id) {
                        handlers.onCompleted?.({
                            job_id: jobId,
                            status: 'COMPLETADO',
                            archivo_id: statusData.archivo_id,
                            nombre_archivo: statusData.nombre_archivo || '',
                            url_editor: statusData.url_editor || '',
                            latencia_segundos: statusData.latencia_segundos,
                            tokens: statusData.tokens,
                        });
                        cleanup();
                        return;
                    } else if (statusData.status === 'ERROR') {
                        handlers.onError?.({
                            job_id: jobId,
                            status: 'ERROR',
                            error: statusData.error || 'Error reportado por el servicio de generación',
                        });
                        cleanup();
                        return;
                    } else if (statusData.status === 'CANCELADO') {
                        handlers.onCanceled?.({
                            job_id: jobId,
                            status: 'CANCELADO',
                            message: statusData.message || 'Generación cancelada por el usuario',
                        });
                        cleanup();
                        return;
                    } else if (statusData.status === 'GENERANDO') {
                        if (statusData.paso_actual || statusData.descripcion) {
                            handlers.onStep?.({
                                job_id: jobId,
                                pasoActual: statusData.paso_actual || 1,
                                totalPasos: statusData.total_pasos || 5,
                                descripcion: statusData.descripcion || '',
                                porcentaje: statusData.porcentaje || 0,
                            });
                        }
                        return;
                    }
                }
            } catch {
                // Silencioso ante errores temporales de conexión
            }

            // Si el socket se cerró definitivamente y no pudimos recuperar el estado
            if (es.readyState === EventSource.CLOSED) {
                cleanup();
                handlers.onError?.({
                    job_id: jobId,
                    status: 'ERROR',
                    error: 'Se interrumpió la conexión con el flujo de eventos de generación de IA.',
                });
            }
        };

        return cleanup;
    }

    /**
     * Wrapper retrocompatible: Inicia la generación y espera el resultado a través del flujo de eventos.
     */
    static async generateEvaluation(params: GenerateEvaluationDTO): Promise<GenerateResponseDTO> {
        const queued = await this.startEvaluation(params);
        return new Promise<GenerateResponseDTO>((resolve, reject) => {
            const cleanup = this.subscribeToJobEvents(queued.job_id, {
                onCompleted: (data) => {
                    cleanup();
                    resolve({
                        success: true,
                        data: {} as DocumentoPlantillaJSON,
                        modelo_utilizado: 'openrouter',
                        latencia_segundos: data.latencia_segundos || 0,
                        tokens: {
                            total_tokens: typeof data.tokens?.total_tokens === 'number' ? data.tokens.total_tokens : undefined,
                        },
                        archivo_id: data.archivo_id,
                        nombre_archivo: data.nombre_archivo,
                    });
                },
                onError: (err) => {
                    cleanup();
                    reject(new Error(err.error));
                },
            });
        });
    }

    /**
     * Wrapper retrocompatible: Inicia la generación de instrumento y espera el resultado a través del flujo de eventos.
     */
    static async generateInstrument(params: GenerateInstrumentDTO): Promise<GenerateResponseDTO> {
        const queued = await this.startInstrument(params);
        return new Promise<GenerateResponseDTO>((resolve, reject) => {
            const cleanup = this.subscribeToJobEvents(queued.job_id, {
                onCompleted: (data) => {
                    cleanup();
                    resolve({
                        success: true,
                        data: {} as DocumentoPlantillaJSON,
                        modelo_utilizado: 'openrouter',
                        latencia_segundos: data.latencia_segundos || 0,
                        tokens: {
                            total_tokens: typeof data.tokens?.total_tokens === 'number' ? data.tokens.total_tokens : undefined,
                        },
                        archivo_id: data.archivo_id,
                        nombre_archivo: data.nombre_archivo,
                    });
                },
                onError: (err) => {
                    cleanup();
                    reject(new Error(err.error));
                },
            });
        });
    }
}
