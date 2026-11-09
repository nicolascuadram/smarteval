import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
    $activeAiGenerations,
    startAiGeneration,
    updateAiGenerationProgress,
    completeAiGeneration,
    clearAiGenerations,
    type AiGenerationJob,
} from '../core/stores/aiGenerationStore';

describe('aiGenerationStore - Aislamiento de Usuario y Purga', () => {
    const mockStorage: Record<string, string> = {};

    beforeEach(() => {
        const mockLocalStorage = {
            getItem: vi.fn((key: string) => mockStorage[key] || null),
            setItem: vi.fn((key: string, val: string) => {
                mockStorage[key] = val;
            }),
            removeItem: vi.fn((key: string) => {
                delete mockStorage[key];
            }),
            clear: vi.fn(() => {
                Object.keys(mockStorage).forEach((k) => delete mockStorage[k]);
            }),
        };

        vi.stubGlobal('localStorage', mockLocalStorage);
        vi.stubGlobal('window', { localStorage: mockLocalStorage });

        // Limpiar estado reactivo antes de cada test
        $activeAiGenerations.set([]);
    });

    it('1. startAiGeneration asigna correctamente el userId del docente', () => {
        const jobId = startAiGeneration({
            userId: 'docente-uuid-123',
            tipoRecurso: 'DOCUMENTO',
            tipoEspecifico: 'PRUEBA',
            tituloDocumento: 'Prueba Parcial 1',
            courseId: 'course-1',
            evalId: 'eval-1',
            totalPasos: 5,
        });

        const jobs = $activeAiGenerations.get();
        expect(jobs).toHaveLength(1);
        expect(jobs[0].id).toBe(jobId);
        expect(jobs[0].userId).toBe('docente-uuid-123');
        expect(jobs[0].estado).toBe('GENERANDO');
    });

    it('2. updateAiGenerationProgress y completeAiGeneration preservan el userId', () => {
        const jobId = startAiGeneration({
            userId: 'docente-uuid-456',
            tipoRecurso: 'INSTRUMENTO',
            tipoEspecifico: 'RUBRICA',
            tituloDocumento: 'Rúbrica de Proyecto',
            courseId: 'course-2',
            evalId: 'eval-2',
        });

        updateAiGenerationProgress(jobId, 3, 'Analizando criterios...', 5, 60);
        let job = $activeAiGenerations.get().find((j) => j.id === jobId);
        expect(job?.pasoActual).toBe(3);
        expect(job?.userId).toBe('docente-uuid-456');

        completeAiGeneration(jobId, 'archivo-id-99', '/docente/editor', 'Rúbrica Final');
        job = $activeAiGenerations.get().find((j) => j.id === jobId);
        expect(job?.estado).toBe('COMPLETADO');
        expect(job?.userId).toBe('docente-uuid-456');
        expect(job?.archivoId).toBe('archivo-id-99');
    });

    it('3. clearAiGenerations purga los trabajos en memoria y limpia localStorage', () => {
        startAiGeneration({
            userId: 'docente-uuid-789',
            tipoRecurso: 'DOCUMENTO',
            tipoEspecifico: 'TAREA',
            tituloDocumento: 'Tarea 1',
            courseId: 'course-3',
            evalId: 'eval-3',
        });

        expect($activeAiGenerations.get()).toHaveLength(1);

        clearAiGenerations();

        expect($activeAiGenerations.get()).toHaveLength(0);
        expect(localStorage.removeItem).toHaveBeenCalledWith('smarteval_ai_generations_v1');
    });
});
