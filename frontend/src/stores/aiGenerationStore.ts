import { atom } from 'nanostores';

export type EstadoGeneracion = 'GENERANDO' | 'COMPLETADO' | 'ERROR';

export interface AiGenerationJob {
    id: string;
    tipoRecurso: 'DOCUMENTO' | 'INSTRUMENTO';
    tipoEspecifico: string; // 'PRUEBA' | 'PROYECTO' | 'LABORATORIO' | 'TAREA' | 'RUBRICA' | 'PAUTA_COTEJO'
    tituloDocumento: string;
    courseId: string;
    evalId: string;
    estado: EstadoGeneracion;
    pasoActual: number;
    totalPasos: number;
    descripcionPaso: string;
    segundos: number;
    startTime: number;
    archivoId?: string;
    urlEditor?: string;
    errorMensaje?: string;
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

const savePersistedJobs = (jobs: AiGenerationJob[]) => {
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

let timerInterval: any = null;
let pollingInterval: any = null;

const ensureTimerRunning = () => {
    if (typeof window === 'undefined' || timerInterval) return;
    timerInterval = setInterval(() => {
        const jobs = $activeAiGenerations.get();
        const generatingCount = jobs.filter((j) => j.estado === 'GENERANDO').length;

        if (generatingCount === 0) {
            clearInterval(timerInterval);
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
    }, 1000);
};

const pollActiveJobsStatus = async () => {
    const jobs = $activeAiGenerations.get();
    const generatingJobs = jobs.filter((j) => j.estado === 'GENERANDO');

    if (generatingJobs.length === 0) {
        if (pollingInterval) {
            clearInterval(pollingInterval);
            pollingInterval = null;
        }
        return;
    }

    for (const job of generatingJobs) {
        try {
            const res = await fetch(`/api/generate/status?job_id=${encodeURIComponent(job.id)}`);
            if (!res.ok) continue;
            const data = await res.json();

            if (data.status === 'COMPLETADO' && data.archivo_id) {
                const editTipo = job.tipoRecurso === 'DOCUMENTO' ? 'PRUEBA' : job.tipoEspecifico;
                const editUrl = `/docente/curso/${job.courseId}/evaluacion/${job.evalId}/plantilla?tipo=${editTipo}&archivoId=${data.archivo_id}`;
                completeAiGeneration(job.id, data.archivo_id, editUrl, data.nombre_archivo);
                window.dispatchEvent(new CustomEvent('smarteval:refresh-files'));
            } else if (data.status === 'ERROR') {
                failAiGeneration(job.id, data.error || 'Error reportado por el servidor');
            }
        } catch {
            // Silencioso ante fallos temporales de conexión
        }
    }
};

const ensurePollingRunning = () => {
    if (typeof window === 'undefined' || pollingInterval) return;
    pollActiveJobsStatus();
    pollingInterval = setInterval(pollActiveJobsStatus, 3500);
};

export const startAiGeneration = (
    params: Omit<AiGenerationJob, 'id' | 'estado' | 'pasoActual' | 'totalPasos' | 'descripcionPaso' | 'segundos' | 'startTime'> & {
        customId?: string;
        totalPasos?: number;
        descripcionPaso?: string;
    }
): string => {
    const id = params.customId || 'gen_' + Math.random().toString(36).substring(2, 9);
    const newJob: AiGenerationJob = {
        ...params,
        id,
        estado: 'GENERANDO',
        pasoActual: 1,
        totalPasos: params.totalPasos || 3,
        descripcionPaso: params.descripcionPaso || (params.tipoRecurso === 'DOCUMENTO'
            ? 'Analizando contexto académico y material RAG...'
            : 'Analizando preguntas de la evaluación base...'),
        segundos: 0,
        startTime: Date.now(),
    };

    $activeAiGenerations.set([...$activeAiGenerations.get().filter((j) => j.id !== id), newJob]);
    ensureTimerRunning();
    ensurePollingRunning();
    return id;
};

export const updateAiGenerationProgress = (
    id: string,
    pasoActual: number,
    descripcionPaso: string
) => {
    const jobs = $activeAiGenerations.get();
    $activeAiGenerations.set(
        jobs.map((job) =>
            job.id === id
                ? { ...job, pasoActual, descripcionPaso }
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
                      descripcionPaso: '¡Documento generado y persistido con éxito!',
                      archivoId,
                      urlEditor,
                      tituloDocumento: tituloFinal || job.tituloDocumento,
                  }
                : job
        )
    );

    const remainingGenerating = $activeAiGenerations.get().filter((j) => j.estado === 'GENERANDO').length;
    if (remainingGenerating === 0) {
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
        if (pollingInterval) {
            clearInterval(pollingInterval);
            pollingInterval = null;
        }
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
    if (remainingGenerating === 0) {
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
        if (pollingInterval) {
            clearInterval(pollingInterval);
            pollingInterval = null;
        }
    }
};

export const dismissAiGeneration = (id: string) => {
    const jobs = $activeAiGenerations.get();
    $activeAiGenerations.set(jobs.filter((j) => j.id !== id));

    const remainingGenerating = $activeAiGenerations.get().filter((j) => j.estado === 'GENERANDO').length;
    if (remainingGenerating === 0) {
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
        if (pollingInterval) {
            clearInterval(pollingInterval);
            pollingInterval = null;
        }
    }
};

// Inicialización en cliente
if (typeof window !== 'undefined') {
    const initialJobs = $activeAiGenerations.get();
    if (initialJobs.some((j) => j.estado === 'GENERANDO')) {
        ensureTimerRunning();
        ensurePollingRunning();
    }

    document.addEventListener('astro:page-load', () => {
        const jobs = loadPersistedJobs();
        $activeAiGenerations.set(jobs);
        if (jobs.some((j) => j.estado === 'GENERANDO')) {
            ensureTimerRunning();
            ensurePollingRunning();
        }
    });
}
