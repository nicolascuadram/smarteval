import {
    AiService,
    type TipoEvaluacionGenerativa,
    type TipoInstrumentoGenerativo,
} from './AiService';
import { ContextService } from './ContextService';
import { FileService } from '../academic/FileService';
import { NotificationService } from '../NotificationService';
import { $userProfile, loadUserProfile } from '../../stores/authStore';
import { feedback } from '../../utils/feedback';
import { generarNombrePorDefecto } from '../../utils/templateNaming';
import {
    $activeAiGenerations,
    startAiGeneration,
    updateAiGenerationProgress,
    completeAiGeneration,
    failAiGeneration,
    cancelAiGenerationLocal,
    dismissAiGeneration,
} from '../../stores/aiGenerationStore';
import type { Archivo } from '../../types/database.types';

export interface LaunchEvaluationParams {
    courseId: string;
    evalId: string;
    evalTitle: string;
    tipo: TipoEvaluacionGenerativa;
    tituloTipo: string;
    prompt: string;
    courseName?: string;
    courseCode?: string;
    coursePeriod?: string;
    selectedFiles?: Archivo[];
    hasContextFiles?: boolean;
    existingFiles?: Archivo[];
    onSuccess?: (archivo: Archivo) => void;
}

export interface LaunchInstrumentParams {
    courseId: string;
    evalId: string;
    evalTitle: string;
    tipo: TipoInstrumentoGenerativo;
    tituloInstrumento: string;
    prompt: string;
    baseJson: Record<string, unknown>;
    baseDocName?: string;
    baseFileId?: string;
    selectedSupportFiles?: Archivo[];
    courseName?: string;
    courseCode?: string;
    coursePeriod?: string;
    existingFiles?: Archivo[];
    cantidadColumnas?: number;
    onSuccess?: (archivo: Archivo) => void;
}

export class AiGenerationManager {
    /**
     * Orquesta la generación asíncrona de un documento de evaluación (Prueba, Laboratorio, Tarea, Proyecto).
     * Pre-suscribe la conexión SSE con el jobId antes del fetch para evitar condiciones de carrera,
     * escucha eventos de pulso de inferencia LLM y finaliza reactivamente.
     */
    static launchEvaluation(params: LaunchEvaluationParams): string {
        const selectedFiles = params.selectedFiles || [];
        const filesToProcess = selectedFiles.filter(
            (f) => f.estado_indexacion !== 'SUCCESS'
        );
        const requiresIndexing = filesToProcess.length > 0;
        const totalSteps = requiresIndexing ? 6 : 5;

        const initialStepDesc = requiresIndexing
            ? `Indexando documentos seleccionados (1 de ${filesToProcess.length})...`
            : (selectedFiles.length > 0
                ? 'Consultando material bibliográfico con RAG y pgvector...'
                : 'Recuperando contexto curricular y pedagógico...');

        const existingFiles = params.existingFiles || [];
        let nombreDocumento = generarNombrePorDefecto(params.tipo, existingFiles);

        const currentUserId = $userProfile.get()?.id;
        const jobId = startAiGeneration({
            userId: currentUserId,
            tipoRecurso: 'DOCUMENTO',
            tipoEspecifico: params.tipo,
            tituloDocumento: nombreDocumento,
            courseId: params.courseId,
            evalId: params.evalId,
            totalPasos: totalSteps,
            descripcionPaso: initialStepDesc,
            porcentaje: 5,
            retryPayload: { ...params },
        });

        feedback.info(
            'Generación iniciada',
            `El asistente IA está estructurando tu ${params.tituloTipo.toLowerCase()} en segundo plano.`
        );

        // Proceso asíncrono en segundo plano
        (async () => {
            let unsubscribeSse: (() => void) | null = null;

            try {
                const user = await loadUserProfile();
                if (!user) {
                    throw new Error('Debes iniciar sesión para generar documentos.');
                }

                // Asegurar asignación de userId si no estaba listo al iniciar
                if (user.id && !currentUserId) {
                    const jobs = $activeAiGenerations.get();
                    $activeAiGenerations.set(
                        jobs.map((j) => (j.id === jobId && !j.userId ? { ...j, userId: user.id } : j))
                    );
                }

                if (!params.existingFiles) {
                    try {
                        const freshFiles = await FileService.getFilesByEvaluation(params.evalId);
                        nombreDocumento = generarNombrePorDefecto(params.tipo, freshFiles);
                    } catch {
                        // Conservar nombre ya calculado
                    }
                }

                // Pre-suscripción SSE: Conectar antes del fetch para garantizar captura de los primeros eventos
                unsubscribeSse = AiService.subscribeToJobEvents(jobId, {
                    onStep: (data) => {
                        updateAiGenerationProgress(
                            jobId,
                            data.pasoActual,
                            data.descripcion,
                            data.totalPasos,
                            data.porcentaje
                        );
                    },
                    onPulse: (data) => {
                        const job = $activeAiGenerations.get().find((j) => j.id === jobId);
                        updateAiGenerationProgress(
                            jobId,
                            job ? job.pasoActual : 3,
                            data.descripcion,
                            job ? job.totalPasos : 5,
                            data.porcentaje
                        );
                    },
                    onCompleted: (data) => {
                        if (unsubscribeSse) {
                            unsubscribeSse();
                            unsubscribeSse = null;
                        }

                        const editTipo = params.tipo;
                        const urlEditor = data.url_editor || `/docente/curso/${params.courseId}/evaluacion/${params.evalId}/plantilla?tipo=${editTipo}&archivoId=${data.archivo_id}`;
                        const nombreFinal = data.nombre_archivo || nombreDocumento;

                        completeAiGeneration(jobId, data.archivo_id, urlEditor, nombreFinal);

                        AiGenerationManager.dispatchAiNotification({
                            tipo: 'IA_GENERACION_COMPLETA',
                            gestorId: user?.id,
                            evalId: params.evalId,
                            courseId: params.courseId,
                            docName: nombreFinal,
                            urlEditor,
                        });

                        feedback.success(
                            'Documento Generado',
                            `"${nombreFinal}" ha sido generado y persistido exitosamente.`
                        );

                        window.dispatchEvent(new CustomEvent('smarteval:refresh-files'));

                        if (params.onSuccess) {
                            params.onSuccess({ id: data.archivo_id, nombre: nombreFinal } as Archivo);
                        }
                    },
                    onError: (data) => {
                        if (unsubscribeSse) {
                            unsubscribeSse();
                            unsubscribeSse = null;
                        }
                        failAiGeneration(jobId, data.error);

                        AiGenerationManager.dispatchAiNotification({
                            tipo: 'IA_GENERACION_ERROR',
                            gestorId: user?.id,
                            evalId: params.evalId,
                            courseId: params.courseId,
                            docName: nombreDocumento,
                            errorReason: data.error,
                        });

                        feedback.error('Error de Generación', data.error);
                    },
                    onCanceled: () => {
                        if (unsubscribeSse) {
                            unsubscribeSse();
                            unsubscribeSse = null;
                        }
                        cancelAiGenerationLocal(jobId);
                    },
                });

                // Paso previo: Indexación de archivos pendientes si aplica
                if (requiresIndexing) {
                    for (let i = 0; i < filesToProcess.length; i++) {
                        const file = filesToProcess[i];
                        updateAiGenerationProgress(
                            jobId,
                            1,
                            `Indexando documentos seleccionados (${i + 1} de ${filesToProcess.length}: "${file.nombre}")...`,
                            totalSteps,
                            Math.round(((i + 1) / filesToProcess.length) * 15)
                        );

                        try {
                            await ContextService.indexFile(file.id, params.evalId);

                            const startTime = Date.now();
                            while (Date.now() - startTime < 60000) {
                                await new Promise((r) => setTimeout(r, 1500));
                                try {
                                    const status = await ContextService.getStatus(file.id);
                                    if (status.estado_indexacion === 'SUCCESS') {
                                        break;
                                    } else if (status.estado_indexacion === 'FAILED') {
                                        console.warn(`[AiGenerationManager] Indexación falló para "${file.nombre}".`);
                                        break;
                                    }
                                } catch {
                                    // Ignorar error transitorio de sondeo
                                }
                            }
                        } catch (idxErr: unknown) {
                            console.warn(`[AiGenerationManager] Error al iniciar indexación de "${file.nombre}":`, idxErr);
                        }
                    }
                }

                // Iniciar trabajo asíncrono en FastAPI con el jobId pre-suscrito
                await AiService.startEvaluation({
                    ref_evaluacion: params.evalId,
                    tipo_evaluacion: params.tipo,
                    instrucciones: params.prompt.trim(),
                    job_id: jobId,
                    ref_gestor: user.id,
                    nombre_docente: user.nombre_completo,
                    archivos_ids: selectedFiles.map((f) => f.id),
                    titulo_documento: nombreDocumento,
                    contexto_adicional: {
                        titulo_evaluacion: params.evalTitle,
                        nombre_curso: params.courseName,
                        codigo_curso: params.courseCode,
                        periodo: params.coursePeriod,
                    },
                });
            } catch (err: unknown) {
                if (unsubscribeSse) {
                    unsubscribeSse();
                    unsubscribeSse = null;
                }
                const error = err as Error;
                console.error('[AiGenerationManager] Error en lanzamiento de evaluación:', error);
                failAiGeneration(jobId, error.message || 'Error al iniciar la generación de evaluación');
                feedback.error('Error de Generación', error.message || 'No fue posible iniciar la generación.');
            }
        })();

        return jobId;
    }

    /**
     * Orquesta la generación asíncrona de un instrumento (Rúbrica o Pauta de Cotejo).
     * Pre-suscribe la conexión SSE con el jobId antes del fetch para evitar condiciones de carrera,
     * escucha eventos de pulso de inferencia LLM y finaliza reactivamente.
     */
    static launchInstrument(params: LaunchInstrumentParams): string {
        const supportFiles = params.selectedSupportFiles || [];
        const filesToProcess = supportFiles.filter(
            (f) => f.estado_indexacion !== 'SUCCESS'
        );
        const requiresIndexing = filesToProcess.length > 0;
        const totalSteps = requiresIndexing ? 6 : 5;

        const initialStepDesc = requiresIndexing
            ? `Indexando material de apoyo seleccionado (1 de ${filesToProcess.length})...`
            : (supportFiles.length > 0
                ? 'Consultando material de apoyo docente con RAG...'
                : 'Iniciando generación de matriz de evaluación...');

        const existingFiles = params.existingFiles || [];
        let nombreInstrumento = generarNombrePorDefecto(params.tipo, existingFiles);

        const currentUserId = $userProfile.get()?.id;
        const jobId = startAiGeneration({
            userId: currentUserId,
            tipoRecurso: 'INSTRUMENTO',
            tipoEspecifico: params.tipo,
            tituloDocumento: nombreInstrumento,
            courseId: params.courseId,
            evalId: params.evalId,
            totalPasos: totalSteps,
            descripcionPaso: initialStepDesc,
            porcentaje: 5,
            retryPayload: { ...params },
        });

        feedback.info(
            'Generación iniciada',
            `El asistente IA está estructurando la ${params.tituloInstrumento.toLowerCase()} en segundo plano.`
        );

        // Proceso asíncrono en segundo plano
        (async () => {
            let unsubscribeSse: (() => void) | null = null;

            try {
                const user = await loadUserProfile();
                if (!user) {
                    throw new Error('Debes iniciar sesión para generar instrumentos.');
                }

                // Asegurar asignación de userId si no estaba listo al iniciar
                if (user.id && !currentUserId) {
                    const jobs = $activeAiGenerations.get();
                    $activeAiGenerations.set(
                        jobs.map((j) => (j.id === jobId && !j.userId ? { ...j, userId: user.id } : j))
                    );
                }

                if (!params.existingFiles) {
                    try {
                        const freshFiles = await FileService.getFilesByEvaluation(params.evalId);
                        nombreInstrumento = generarNombrePorDefecto(params.tipo, freshFiles);
                    } catch {
                        // Conservar nombre ya calculado
                    }
                }

                // Pre-suscripción SSE: Conectar antes del fetch para garantizar captura de los primeros eventos
                unsubscribeSse = AiService.subscribeToJobEvents(jobId, {
                    onStep: (data) => {
                        updateAiGenerationProgress(
                            jobId,
                            data.pasoActual,
                            data.descripcion,
                            data.totalPasos,
                            data.porcentaje
                        );
                    },
                    onPulse: (data) => {
                        const job = $activeAiGenerations.get().find((j) => j.id === jobId);
                        updateAiGenerationProgress(
                            jobId,
                            job ? job.pasoActual : 3,
                            data.descripcion,
                            job ? job.totalPasos : 5,
                            data.porcentaje
                        );
                    },
                    onCompleted: (data) => {
                        if (unsubscribeSse) {
                            unsubscribeSse();
                            unsubscribeSse = null;
                        }

                        const urlTipo = params.tipo;
                        const urlEditor = data.url_editor || `/docente/curso/${params.courseId}/evaluacion/${params.evalId}/plantilla?tipo=${urlTipo}&archivoId=${data.archivo_id}`;
                        const nombreFinal = data.nombre_archivo || nombreInstrumento;

                        completeAiGeneration(jobId, data.archivo_id, urlEditor, nombreFinal);

                        AiGenerationManager.dispatchAiNotification({
                            tipo: 'IA_GENERACION_COMPLETA',
                            gestorId: user?.id,
                            evalId: params.evalId,
                            courseId: params.courseId,
                            docName: nombreFinal,
                            urlEditor,
                        });

                        feedback.success(
                            'Instrumento Generado',
                            `"${nombreFinal}" ha sido generado y guardado exitosamente.`
                        );

                        window.dispatchEvent(new CustomEvent('smarteval:refresh-files'));

                        if (params.onSuccess) {
                            params.onSuccess({ id: data.archivo_id, nombre: nombreFinal } as Archivo);
                        }
                    },
                    onError: (data) => {
                        if (unsubscribeSse) {
                            unsubscribeSse();
                            unsubscribeSse = null;
                        }
                        failAiGeneration(jobId, data.error);

                        AiGenerationManager.dispatchAiNotification({
                            tipo: 'IA_GENERACION_ERROR',
                            gestorId: user?.id,
                            evalId: params.evalId,
                            courseId: params.courseId,
                            docName: nombreInstrumento,
                            errorReason: data.error,
                        });

                        feedback.error('Error de Generación', data.error);
                    },
                    onCanceled: () => {
                        if (unsubscribeSse) {
                            unsubscribeSse();
                            unsubscribeSse = null;
                        }
                        cancelAiGenerationLocal(jobId);
                    },
                });

                // Paso previo: Indexación de archivos de apoyo pendientes si aplica
                if (requiresIndexing) {
                    for (let i = 0; i < filesToProcess.length; i++) {
                        const file = filesToProcess[i];
                        updateAiGenerationProgress(
                            jobId,
                            1,
                            `Indexando material de apoyo (${i + 1} de ${filesToProcess.length}: "${file.nombre}")...`,
                            totalSteps,
                            Math.round(((i + 1) / filesToProcess.length) * 15)
                        );

                        try {
                            await ContextService.indexFile(file.id, params.evalId);

                            const startTime = Date.now();
                            while (Date.now() - startTime < 60000) {
                                await new Promise((r) => setTimeout(r, 1500));
                                try {
                                    const status = await ContextService.getStatus(file.id);
                                    if (status.estado_indexacion === 'SUCCESS') {
                                        break;
                                    } else if (status.estado_indexacion === 'FAILED') {
                                        console.warn(`[AiGenerationManager] Indexación falló para "${file.nombre}".`);
                                        break;
                                    }
                                } catch {
                                    // Ignorar error transitorio de sondeo
                                }
                            }
                        } catch (idxErr: unknown) {
                            console.warn(`[AiGenerationManager] Error al iniciar indexación de "${file.nombre}":`, idxErr);
                        }
                    }
                }

                // Iniciar trabajo asíncrono en FastAPI con el jobId pre-suscrito
                await AiService.startInstrument({
                    ref_evaluacion: params.evalId,
                    tipo_instrumento: params.tipo,
                    prueba_json: params.baseJson,
                    ref_archivo_base: params.baseFileId,
                    instrucciones: params.prompt.trim(),
                    cantidad_columnas: params.cantidadColumnas,
                    job_id: jobId,
                    ref_gestor: user.id,
                    nombre_docente: user.nombre_completo,
                    titulo_documento: nombreInstrumento,
                    archivos_ids: supportFiles.length > 0 ? supportFiles.map((f) => f.id) : undefined,
                    contexto_adicional: {
                        titulo_evaluacion: params.evalTitle,
                        nombre_documento_base: params.baseDocName,
                        nombre_curso: params.courseName,
                        codigo_curso: params.courseCode,
                        periodo: params.coursePeriod,
                    },
                });
            } catch (err: unknown) {
                if (unsubscribeSse) {
                    unsubscribeSse();
                    unsubscribeSse = null;
                }
                const error = err as Error;
                console.error('[AiGenerationManager] Error en lanzamiento de instrumento:', error);
                failAiGeneration(jobId, error.message || 'Error al iniciar la generación de instrumento');
                feedback.error('Error de Generación', error.message || 'No fue posible iniciar la generación.');
            }
        })();

        return jobId;
    }

    /**
     * Cancela un trabajo de generación en segundo plano y actualiza el estado localmente.
     */
    static async cancelGeneration(jobId: string): Promise<boolean> {
        // Actualizar reactivamente de inmediato para máxima responsividad en UI
        cancelAiGenerationLocal(jobId);

        try {
            await AiService.cancelGeneration(jobId);
            feedback.info('Generación cancelada', 'El trabajo ha sido detenido en el servidor.');
            return true;
        } catch (err: unknown) {
            const error = err as Error;
            console.warn('[AiGenerationManager] Error al notificar cancelación al backend:', error);
            // El estado local ya se encuentra marcado como cancelado
            return false;
        }
    }

    /**
     * Reintenta una generación fallida utilizando el payload de configuración previamente almacenado.
     */
    static retryGeneration(jobId: string): string | null {
        const jobs = $activeAiGenerations.get();
        const job = jobs.find((j) => j.id === jobId);

        if (!job || !job.retryPayload) {
            feedback.error('No se pudo reintentar', 'No se encontraron los parámetros originales del trabajo.');
            return null;
        }

        const payload = job.retryPayload;

        // Descartar el trabajo anterior con error
        dismissAiGeneration(jobId);

        feedback.info('Reintentando generación', `Relanzando "${job.tituloDocumento}" con la configuración original...`);

        if (job.tipoRecurso === 'DOCUMENTO') {
            return AiGenerationManager.launchEvaluation(payload as LaunchEvaluationParams);
        } else {
            return AiGenerationManager.launchInstrument(payload as LaunchInstrumentParams);
        }
    }

    private static dispatchAiNotification(params: {
        tipo: 'IA_GENERACION_COMPLETA' | 'IA_GENERACION_ERROR';
        gestorId?: string;
        evalId?: string;
        courseId?: string;
        docName?: string;
        urlEditor?: string;
        errorReason?: string;
    }): void {
        if (typeof window === 'undefined') return;

        NotificationService.dispatch({
            tipo_evento: params.tipo,
            payload: {
                gestorId: params.gestorId,
                ref_emisor: params.gestorId,
                ref_evaluacion: params.evalId,
                ref_curso: params.courseId,
                docName: params.docName,
                urlEditor: params.urlEditor,
                errorReason: params.errorReason,
            },
        }).catch((err) => {
            console.warn('[AiGenerationManager] Error no bloqueante al despachar notificación de IA:', err);
        });
    }
}
