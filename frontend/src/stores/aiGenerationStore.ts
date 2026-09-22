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
    archivoId?: string;
    urlEditor?: string;
    errorMensaje?: string;
}

export const $activeAiGenerations = atom<AiGenerationJob[]>([]);

let timerInterval: any = null;

const ensureTimerRunning = () => {
    if (timerInterval) return;
    timerInterval = setInterval(() => {
        const jobs = $activeAiGenerations.get();
        const generatingCount = jobs.filter((j) => j.estado === 'GENERANDO').length;

        if (generatingCount === 0) {
            clearInterval(timerInterval);
            timerInterval = null;
            return;
        }

        $activeAiGenerations.set(
            jobs.map((job) =>
                job.estado === 'GENERANDO'
                    ? { ...job, segundos: job.segundos + 1 }
                    : job
            )
        );
    }, 1000);
};

export const startAiGeneration = (
    params: Omit<AiGenerationJob, 'id' | 'estado' | 'pasoActual' | 'totalPasos' | 'descripcionPaso' | 'segundos'>
): string => {
    const id = 'gen_' + Math.random().toString(36).substring(2, 9);
    const newJob: AiGenerationJob = {
        ...params,
        id,
        estado: 'GENERANDO',
        pasoActual: 1,
        totalPasos: 3,
        descripcionPaso: params.tipoRecurso === 'DOCUMENTO'
            ? 'Analizando contexto académico y material RAG...'
            : 'Analizando preguntas de la evaluación base...',
        segundos: 0,
    };

    $activeAiGenerations.set([...$activeAiGenerations.get(), newJob]);
    ensureTimerRunning();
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
                      pasoActual: 3,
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

export const dismissAiGeneration = (id: string) => {
    const jobs = $activeAiGenerations.get();
    $activeAiGenerations.set(jobs.filter((j) => j.id !== id));

    const remainingGenerating = $activeAiGenerations.get().filter((j) => j.estado === 'GENERANDO').length;
    if (remainingGenerating === 0 && timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
};
