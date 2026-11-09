import { atom } from 'nanostores';

export type EstadoGeneracion = 'GENERANDO' | 'COMPLETADO' | 'ERROR' | 'CANCELADO';

export interface AiGenerationJob {
    id: string;
    userId?: string;
    tipoRecurso: 'DOCUMENTO' | 'INSTRUMENTO';
    tipoEspecifico: string; // 'PRUEBA' | 'PROYECTO' | 'LABORATORIO' | 'TAREA' | 'RUBRICA' | 'PAUTA_COTEJO'
    tituloDocumento: string;
    courseId: string;
    evalId: string;
    estado: EstadoGeneracion;
    pasoActual: number;
    totalPasos: number;
    descripcionPaso: string;
    porcentaje?: number;
    segundos: number;
    startTime: number;
    archivoId?: string;
    urlEditor?: string;
    errorMensaje?: string;
    retryPayload?: Record<string, any>;
}

const STORAGE_KEY = 'smarteval_ai_generations_v1';

const loadPersistedJobs = (): AiGenerationJob[] => {
    if (typeof window === 'undefined') return [];
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            const now = Date.now();
            return parsed.map((j) => ({
                ...j,
                segundos: j.startTime ? Math.max(0, Math.floor((now - j.startTime) / 1000)) : j.segundos || 0,
            }));
        }
    } catch (e) {
        console.error('[AiGenerationStore] Error al hidratar trabajos desde localStorage:', e);
    }
    return [];
};

const savePersistedJobs = (jobs: readonly AiGenerationJob[]) => {
    if (typeof window === 'undefined') return;
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(jobs));
    } catch (e) {
        console.error('[AiGenerationStore] Error al persistir trabajos en localStorage:', e);
    }
};

export const $activeAiGenerations = atom<AiGenerationJob[]>(loadPersistedJobs());

if (typeof window !== 'undefined') {
    $activeAiGenerations.subscribe((jobs) => {
        savePersistedJobs(jobs);
    });
}

let timerInterval: ReturnType<typeof setInterval> | null = null;
let pollTicks = 0;

/**
 * Función de sincronización bidireccional: consulta el estado en memoria del servidor
 * Garantiza avance en tiempo real incluso si proxies intermedios o túneles retienen chunks SSE.
 */
export const pollActiveJobsStatus = async () => {
    const jobs = $activeAiGenerations.get();
    const generatingJobs = jobs.filter((j) => j.estado === 'GENERANDO');

    if (generatingJobs.length === 0) {
        return;
    }

    for (const job of generatingJobs) {
        try {
            const res = await fetch(`/api/generate/status?job_id=${encodeURIComponent(job.id)}`);
            if (!res.ok) continue;
            const data = await res.json();

            if (data.status === 'COMPLETADO' && data.archivo_id) {
                const editTipo = job.tipoRecurso === 'DOCUMENTO' ? 'PRUEBA' : job.tipoEspecifico;
                const editUrl = data.url_editor || `/docente/curso/${job.courseId}/evaluacion/${job.evalId}/plantilla?tipo=${editTipo}&archivoId=${data.archivo_id}`;
                completeAiGeneration(job.id, data.archivo_id, editUrl, data.nombre_archivo);
                window.dispatchEvent(new CustomEvent('smarteval:refresh-files'));
            } else if (data.status === 'ERROR') {
                failAiGeneration(job.id, data.error || 'Error reportado por el servidor');
            } else if (data.status === 'CANCELADO') {
                cancelAiGenerationLocal(job.id);
            } else if (data.status === 'GENERANDO') {
                // Sincronización continua de fase, descripción y porcentaje del backend
                if (data.paso_actual !== undefined || data.porcentaje !== undefined || data.descripcion) {
                    updateAiGenerationProgress(
                        job.id,
                        data.paso_actual ?? job.pasoActual,
                        data.descripcion || job.descripcionPaso,
                        data.total_pasos ?? job.totalPasos,
                        data.porcentaje ?? job.porcentaje
                    );
                }
            }
        } catch {
            // Silencioso ante fallos temporales de conexión
        }
    }
};

const ensureTimerRunning = () => {
    if (typeof window === 'undefined' || timerInterval) return;
    pollTicks = 0;
    timerInterval = setInterval(() => {
        const jobs = $activeAiGenerations.get();
        const generatingCount = jobs.filter((j) => j.estado === 'GENERANDO').length;

        if (generatingCount === 0) {
            if (timerInterval) clearInterval(timerInterval);
            timerInterval = null;
            return;
        }

        const now = Date.now();
        $activeAiGenerations.set(
            jobs.map((job) =>
                job.estado === 'GENERANDO'
                    ? {
                          ...job,
                          segundos: Math.max(0, Math.floor((now - (job.startTime || now)) / 1000)),
                      }
                    : job
            )
        );

        // Cada 2 segundos sincroniza el estado real desde el backend para garantizar fluidez absoluta
        pollTicks++;
        if (pollTicks >= 2) {
            pollTicks = 0;
            pollActiveJobsStatus();
        }
    }, 1000);
};

export const startAiGeneration = (
    params: Omit<AiGenerationJob, 'id' | 'estado' | 'pasoActual' | 'totalPasos' | 'descripcionPaso' | 'segundos' | 'startTime'> & {
        customId?: string;
        totalPasos?: number;
        descripcionPaso?: string;
        porcentaje?: number;
    }
): string => {
    const id = params.customId || 'gen_' + Math.random().toString(36).substring(2, 9);
    const newJob: AiGenerationJob = {
        ...params,
        id,
        estado: 'GENERANDO',
        pasoActual: 1,
        totalPasos: params.totalPasos || 5,
        descripcionPaso: params.descripcionPaso || (params.tipoRecurso === 'DOCUMENTO'
            ? 'Iniciando generación con asistente IA...'
            : 'Iniciando estructuración de matriz con asistente IA...'),
        porcentaje: params.porcentaje ?? 0,
        segundos: 0,
        startTime: Date.now(),
    };

    $activeAiGenerations.set([...$activeAiGenerations.get().filter((j) => j.id !== id), newJob]);
    ensureTimerRunning();
    return id;
};

export const updateAiGenerationProgress = (
    id: string,
    pasoActual: number,
    descripcionPaso: string,
    totalPasos?: number,
    porcentaje?: number
) => {
    const jobs = $activeAiGenerations.get();
    $activeAiGenerations.set(
        jobs.map((job) =>
            job.id === id
                ? {
                      ...job,
                      pasoActual,
                      descripcionPaso,
                      totalPasos: totalPasos !== undefined ? totalPasos : job.totalPasos,
                      porcentaje: porcentaje !== undefined ? porcentaje : job.porcentaje,
                  }
                : job
        )
    );
};

export const completeAiGeneration = (
    id: string,
    archivoId: string,
    urlEditor: string,
    tituloFinal?: string
) => {
    const jobs = $activeAiGenerations.get();
    $activeAiGenerations.set(
        jobs.map((job) =>
            job.id === id
                ? {
                      ...job,
                      estado: 'COMPLETADO',
                      pasoActual: job.totalPasos,
                      porcentaje: 100,
                      descripcionPaso: '¡Documento generado y persistido con éxito!',
                      archivoId,
                      urlEditor,
                      tituloDocumento: tituloFinal || job.tituloDocumento,
                  }
                : job
        )
    );

    const remainingGenerating = $activeAiGenerations.get().filter((j) => j.estado === 'GENERANDO').length;
    if (remainingGenerating === 0 && timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
};

export const failAiGeneration = (id: string, errorMensaje: string) => {
    const jobs = $activeAiGenerations.get();
    $activeAiGenerations.set(
        jobs.map((job) =>
            job.id === id
                ? {
                      ...job,
                      estado: 'ERROR',
                      errorMensaje,
                  }
                : job
        )
    );

    const remainingGenerating = $activeAiGenerations.get().filter((j) => j.estado === 'GENERANDO').length;
    if (remainingGenerating === 0 && timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
};

export const cancelAiGenerationLocal = (id: string) => {
    const jobs = $activeAiGenerations.get();
    $activeAiGenerations.set(
        jobs.map((job) =>
            job.id === id
                ? {
                      ...job,
                      estado: 'CANCELADO',
                      descripcionPaso: 'Generación cancelada por el usuario.',
                  }
                : job
        )
    );

    const remainingGenerating = $activeAiGenerations.get().filter((j) => j.estado === 'GENERANDO').length;
    if (remainingGenerating === 0 && timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
};

export const dismissAiGeneration = (id: string) => {
    const jobs = $activeAiGenerations.get();
    $activeAiGenerations.set(jobs.filter((j) => j.id !== id));

    const remainingGenerating = $activeAiGenerations.get().filter((j) => j.estado === 'GENERANDO').length;
    if (remainingGenerating === 0 && timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
};

/**
 * Limpia y purga el estado de las generaciones con IA.
 * Detiene los temporizadores activos, resetea el almacén reactivo y elimina la clave en localStorage.
 */
export const clearAiGenerations = (): void => {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
    $activeAiGenerations.set([]);
    if (typeof window !== 'undefined') {
        try {
            localStorage.removeItem(STORAGE_KEY);
        } catch (e) {
            console.error('[AiGenerationStore] Error al purgar localStorage:', e);
        }
    }
};

// Inicialización en cliente
if (typeof window !== 'undefined') {
    const initialJobs = $activeAiGenerations.get();
    if (initialJobs.some((j) => j.estado === 'GENERANDO')) {
        ensureTimerRunning();
        pollActiveJobsStatus();
    }

    document.addEventListener('astro:page-load', () => {
        const jobs = loadPersistedJobs();
        $activeAiGenerations.set(jobs);
        if (jobs.some((j) => j.estado === 'GENERANDO')) {
            ensureTimerRunning();
            pollActiveJobsStatus();
        }
    });
}
