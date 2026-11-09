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
const TTL_24_HOURS_MS = 24 * 60 * 60 * 1000;

let timerInterval: ReturnType<typeof setInterval> | null = null;
let pollTicks = 0;
let isResettingMemory = false;
let isHydrating = false;
let activeUserId: string | null = null;

const isStorageAvailable = (): boolean => {
    return typeof localStorage !== 'undefined';
};

/**
 * Lee de forma segura los trabajos almacenados en localStorage podando
 * automáticamente aquellos que superen las 24 horas de antigüedad.
 */
const readValidStorageJobs = (): AiGenerationJob[] => {
    if (!isStorageAvailable()) return [];
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];

        const now = Date.now();
        return parsed.filter((j) => !j.startTime || now - j.startTime < TTL_24_HOURS_MS);
    } catch (e) {
        console.error('[AiGenerationStore] Error al leer trabajos desde localStorage:', e);
        return [];
    }
};

/**
 * Fusiona de forma no destructiva los trabajos en memoria del usuario activo en localStorage.
 * Preserva intactos los trabajos de otros usuarios y poda registros expirados (>24h).
 */
export const mergeUserJobsToStorage = (jobs: readonly AiGenerationJob[], userId?: string) => {
    if (!isStorageAvailable()) return;
    try {
        const targetUserId = userId || activeUserId || jobs.find((j) => j.userId)?.userId;
        const validStored = readValidStorageJobs();
        const now = Date.now();
        const validCurrent = jobs.filter((j) => !j.startTime || now - j.startTime < TTL_24_HOURS_MS);

        let merged: AiGenerationJob[];

        if (targetUserId) {
            // Conservar trabajos de otros docentes y reemplazar los del docente actual
            const otherUsersJobs = validStored.filter((j) => j.userId !== targetUserId);
            merged = [...otherUsersJobs, ...validCurrent];
        } else {
            // Si no hay userId identificable, fusionar por ID de trabajo
            const jobMap = new Map<string, AiGenerationJob>();
            validStored.forEach((j) => jobMap.set(j.id, j));
            validCurrent.forEach((j) => jobMap.set(j.id, j));
            merged = Array.from(jobMap.values());
        }

        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    } catch (e) {
        console.error('[AiGenerationStore] Error al fusionar trabajos en localStorage:', e);
    }
};

export const $activeAiGenerations = atom<AiGenerationJob[]>([]);

$activeAiGenerations.subscribe((jobs) => {
    if (isResettingMemory || isHydrating) return;
    if (!isStorageAvailable()) return;
    mergeUserJobsToStorage(jobs, activeUserId || undefined);
});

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
    if (params.userId) {
        activeUserId = params.userId;
    }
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
 * Resetea en memoria reactiva los trabajos activos sin borrar localStorage.
 * Detiene los temporizadores de sondeo y vacía $activeAiGenerations.
 */
export const resetActiveGenerationsMemory = (): void => {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
    isResettingMemory = true;
    $activeAiGenerations.set([]);
    activeUserId = null;
    isResettingMemory = false;
};

/**
 * Rehidrata y sincroniza los trabajos del docente autenticado desde localStorage.
 * Poda registros que superen 24 horas, filtra los trabajos asociados al userId indicado,
 * actualiza el átomo reactivo y reanuda el sondeo si hay generaciones en curso.
 */
export const hydrateUserAiGenerations = async (userId: string): Promise<void> => {
    if (!isStorageAvailable() || !userId) return;
    activeUserId = userId;

    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            isHydrating = true;
            $activeAiGenerations.set([]);
            isHydrating = false;
            return;
        }

        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
            isHydrating = true;
            $activeAiGenerations.set([]);
            isHydrating = false;
            return;
        }

        const now = Date.now();
        // 1. Podar trabajos expirados (>24 horas)
        const validStored = parsed.filter(
            (j) => !j.startTime || now - j.startTime < TTL_24_HOURS_MS
        );

        // Si se eliminaron trabajos expirados, actualizar localStorage
        if (validStored.length !== parsed.length) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(validStored));
        }

        // 2. Filtrar trabajos que coincidan con el userId del docente
        const userJobs = validStored
            .filter((j) => j.userId === userId)
            .map((j) => ({
                ...j,
                segundos: j.startTime ? Math.max(0, Math.floor((now - j.startTime) / 1000)) : j.segundos || 0,
            }));

        // 3. Actualizar el átomo sin disparar escrituras redundantes
        isHydrating = true;
        $activeAiGenerations.set(userJobs);
        isHydrating = false;

        // 4. Si hay trabajos en estado GENERANDO, reanudar conteo y consultar estado
        if (userJobs.some((j) => j.estado === 'GENERANDO')) {
            ensureTimerRunning();
            await pollActiveJobsStatus();
        }
    } catch (e) {
        console.error('[AiGenerationStore] Error al hidratar trabajos del usuario:', e);
    }
};

/**
 * Alias retrocompatible para reseteo no destructivo en memoria.
 */
export const clearAiGenerations = (): void => {
    resetActiveGenerationsMemory();
};

// Inicialización en cliente
if (typeof window !== 'undefined') {
    document.addEventListener('astro:page-load', () => {
        if (activeUserId) {
            hydrateUserAiGenerations(activeUserId);
        }
    });
}
