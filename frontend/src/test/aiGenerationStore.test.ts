import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
    $activeAiGenerations,
    startAiGeneration,
    updateAiGenerationProgress,
    completeAiGeneration,
    resetActiveGenerationsMemory,
    hydrateUserAiGenerations,
    clearAiGenerations,
    type AiGenerationJob,
} from '../core/stores/aiGenerationStore';

describe('aiGenerationStore - Aislamiento de Usuario y Persistencia Multisesión', () => {
    let mockStorage: Record<string, string> = {};

    beforeEach(() => {
        mockStorage = {};
        const mockLocalStorage = {
            getItem: vi.fn((key: string) => mockStorage[key] || null),
            setItem: vi.fn((key: string, val: string) => {
                mockStorage[key] = val;
            }),
            removeItem: vi.fn((key: string) => {
                delete mockStorage[key];
            }),
            clear: vi.fn(() => {
                mockStorage = {};
            }),
        };

        vi.stubGlobal('localStorage', mockLocalStorage);
        vi.stubGlobal('window', { localStorage: mockLocalStorage });

        // Limpiar estado reactivo antes de cada test
        resetActiveGenerationsMemory();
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

    it('3. resetActiveGenerationsMemory limpia la memoria reactiva pero conserva los datos en localStorage', () => {
        startAiGeneration({
            userId: 'docente-uuid-789',
            tipoRecurso: 'DOCUMENTO',
            tipoEspecifico: 'TAREA',
            tituloDocumento: 'Tarea 1',
            courseId: 'course-3',
            evalId: 'eval-3',
        });

        expect($activeAiGenerations.get()).toHaveLength(1);
        const storedBefore = mockStorage['smarteval_ai_generations_v1'];
        expect(storedBefore).toBeDefined();

        // Ejecutar reseteo no destructivo
        resetActiveGenerationsMemory();

        // En memoria debe estar limpio
        expect($activeAiGenerations.get()).toHaveLength(0);
        // En localStorage debe conservarse el trabajo intacto
        expect(mockStorage['smarteval_ai_generations_v1']).toBeDefined();
        const parsed = JSON.parse(mockStorage['smarteval_ai_generations_v1']);
        expect(parsed).toHaveLength(1);
        expect(parsed[0].userId).toBe('docente-uuid-789');
    });

    it('4. hydrateUserAiGenerations restaura y filtra los trabajos por userId del docente', async () => {
        const storedJobs: Partial<AiGenerationJob>[] = [
            {
                id: 'job-docente-A',
                userId: 'docente-A',
                tipoRecurso: 'DOCUMENTO',
                tipoEspecifico: 'PRUEBA',
                tituloDocumento: 'Certamen 1',
                courseId: 'c1',
                evalId: 'e1',
                estado: 'COMPLETADO',
                pasoActual: 5,
                totalPasos: 5,
                descripcionPaso: 'Listo',
                segundos: 10,
                startTime: Date.now() - 10000,
            },
            {
                id: 'job-docente-B',
                userId: 'docente-B',
                tipoRecurso: 'INSTRUMENTO',
                tipoEspecifico: 'RUBRICA',
                tituloDocumento: 'Rúbrica 1',
                courseId: 'c2',
                evalId: 'e2',
                estado: 'COMPLETADO',
                pasoActual: 5,
                totalPasos: 5,
                descripcionPaso: 'Listo',
                segundos: 20,
                startTime: Date.now() - 20000,
            },
        ];

        mockStorage['smarteval_ai_generations_v1'] = JSON.stringify(storedJobs);

        // Hidratar para Docente A
        await hydrateUserAiGenerations('docente-A');
        let active = $activeAiGenerations.get();
        expect(active).toHaveLength(1);
        expect(active[0].id).toBe('job-docente-A');
        expect(active[0].userId).toBe('docente-A');

        // Hidratar para Docente B
        await hydrateUserAiGenerations('docente-B');
        active = $activeAiGenerations.get();
        expect(active).toHaveLength(1);
        expect(active[0].id).toBe('job-docente-B');
        expect(active[0].userId).toBe('docente-B');
    });

    it('5. hydrateUserAiGenerations poda y descarta trabajos con más de 24 horas de antigüedad', async () => {
        const now = Date.now();
        const storedJobs: Partial<AiGenerationJob>[] = [
            {
                id: 'job-fresco',
                userId: 'docente-C',
                tipoRecurso: 'DOCUMENTO',
                tipoEspecifico: 'PRUEBA',
                tituloDocumento: 'Prueba Fresca',
                courseId: 'c3',
                evalId: 'e3',
                estado: 'COMPLETADO',
                pasoActual: 5,
                totalPasos: 5,
                descripcionPaso: 'Listo',
                segundos: 30,
                startTime: now - 2 * 60 * 60 * 1000, // 2 horas de antigüedad (válido)
            },
            {
                id: 'job-expirado',
                userId: 'docente-C',
                tipoRecurso: 'DOCUMENTO',
                tipoEspecifico: 'TAREA',
                tituloDocumento: 'Tarea Antigua',
                courseId: 'c3',
                evalId: 'e3',
                estado: 'COMPLETADO',
                pasoActual: 5,
                totalPasos: 5,
                descripcionPaso: 'Listo',
                segundos: 40,
                startTime: now - 26 * 60 * 60 * 1000, // 26 horas de antigüedad (expirado)
            },
        ];

        mockStorage['smarteval_ai_generations_v1'] = JSON.stringify(storedJobs);

        await hydrateUserAiGenerations('docente-C');
        const active = $activeAiGenerations.get();
        expect(active).toHaveLength(1);
        expect(active[0].id).toBe('job-fresco');

        // Verificar que en localStorage también se podó el expirado
        const inStorage = JSON.parse(mockStorage['smarteval_ai_generations_v1']);
        expect(inStorage).toHaveLength(1);
        expect(inStorage[0].id).toBe('job-fresco');
    });

    it('6. mergeUserJobsToStorage aísla trabajos entre múltiples docentes sin sobrescribir datos ajenos', () => {
        // Docente 1 inicia un trabajo
        startAiGeneration({
            userId: 'docente-1',
            tipoRecurso: 'DOCUMENTO',
            tipoEspecifico: 'PRUEBA',
            tituloDocumento: 'Prueba Docente 1',
            courseId: 'c1',
            evalId: 'e1',
        });

        // Simular logout
        resetActiveGenerationsMemory();
        expect($activeAiGenerations.get()).toHaveLength(0);

        // Docente 2 inicia un trabajo
        startAiGeneration({
            userId: 'docente-2',
            tipoRecurso: 'INSTRUMENTO',
            tipoEspecifico: 'RUBRICA',
            tituloDocumento: 'Rúbrica Docente 2',
            courseId: 'c2',
            evalId: 'e2',
        });

        // En localStorage deben coexistir ambos trabajos
        const inStorage = JSON.parse(mockStorage['smarteval_ai_generations_v1']);
        expect(inStorage).toHaveLength(2);
        const userIds = inStorage.map((j: AiGenerationJob) => j.userId);
        expect(userIds).toContain('docente-1');
        expect(userIds).toContain('docente-2');
    });
});
