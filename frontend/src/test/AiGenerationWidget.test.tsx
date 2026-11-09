import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('astro:transitions/client', () => ({
    navigate: vi.fn(),
}));

vi.mock('../utils/supabase', () => ({
    supabase: {
        auth: {
            getSession: vi.fn(),
            onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
        },
    },
}));

vi.mock('@core/utils/supabase', () => ({
    supabase: {
        auth: {
            getSession: vi.fn(),
            onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
        },
    },
}));

vi.mock('@services/ai/AiGenerationManager', () => ({
    AiGenerationManager: {
        cancelGeneration: vi.fn(),
        retryGeneration: vi.fn(),
    },
}));

import { AiGenerationWidget } from '../components/ia/AiGenerationWidget';
import { $activeAiGenerations, type AiGenerationJob } from '../core/stores/aiGenerationStore';
import { $userProfile, $authStatus } from '../core/stores/authStore';
import type { Usuario } from '../core/types/database.types';

describe('AiGenerationWidget - Restricción de Ruta, Rol y Usuario', () => {
    const mockDocenteUser: Usuario = {
        id: 'user-docente-1',
        nombre_completo: 'Profesor Carlos',
        correo: 'carlos@utalca.cl',
        rol: 'DOCENTE',
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
    };

    const mockAdminUser: Usuario = {
        id: 'user-admin-1',
        nombre_completo: 'Administrador General',
        correo: 'admin@utalca.cl',
        rol: 'ADMIN',
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
    };

    const mockEstudianteUser: Usuario = {
        id: 'user-estudiante-1',
        nombre_completo: 'Estudiante Juan',
        correo: 'juan@alumnos.utalca.cl',
        rol: 'ESTUDIANTE',
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
    };

    const mockJobDocente: AiGenerationJob = {
        id: 'job-1',
        userId: 'user-docente-1',
        tipoRecurso: 'DOCUMENTO',
        tipoEspecifico: 'PRUEBA',
        tituloDocumento: 'Prueba de Algoritmos',
        courseId: 'curso-1',
        evalId: 'eval-1',
        estado: 'GENERANDO',
        pasoActual: 2,
        totalPasos: 5,
        descripcionPaso: 'Generando preguntas...',
        segundos: 12,
        startTime: Date.now(),
    };

    beforeEach(() => {
        $activeAiGenerations.set([]);
        $userProfile.set(null);
        $authStatus.set('UNAUTHENTICATED');
    });

    it('1. No se renderiza en rutas no docentes (/admin, /estudiante, /auth)', () => {
        $activeAiGenerations.set([mockJobDocente]);
        $userProfile.set(mockDocenteUser);
        $authStatus.set('AUTHENTICATED');

        const htmlAdmin = renderToStaticMarkup(<AiGenerationWidget currentPath="/admin/docentes" />);
        expect(htmlAdmin).toBe('');

        const htmlEstudiante = renderToStaticMarkup(<AiGenerationWidget currentPath="/estudiante/cursos" />);
        expect(htmlEstudiante).toBe('');

        const htmlAuth = renderToStaticMarkup(<AiGenerationWidget currentPath="/auth" />);
        expect(htmlAuth).toBe('');
    });

    it('2. No se renderiza si el usuario no está autenticado', () => {
        $activeAiGenerations.set([mockJobDocente]);
        $userProfile.set(null);
        $authStatus.set('UNAUTHENTICATED');

        const html = renderToStaticMarkup(<AiGenerationWidget currentPath="/docente/cursos" />);
        expect(html).toBe('');
    });

    it('3. No se renderiza si el usuario autenticado tiene rol ADMIN o ESTUDIANTE', () => {
        $activeAiGenerations.set([mockJobDocente]);

        // Rol ADMIN
        $userProfile.set(mockAdminUser);
        $authStatus.set('AUTHENTICATED');
        const htmlAdmin = renderToStaticMarkup(<AiGenerationWidget currentPath="/docente/cursos" />);
        expect(htmlAdmin).toBe('');

        // Rol ESTUDIANTE
        $userProfile.set(mockEstudianteUser);
        $authStatus.set('AUTHENTICATED');
        const htmlEstudiante = renderToStaticMarkup(<AiGenerationWidget currentPath="/docente/cursos" />);
        expect(htmlEstudiante).toBe('');
    });

    it('4. No se renderiza si los trabajos pertenecen a otro docente', () => {
        const mockOtroDocenteJob: AiGenerationJob = {
            ...mockJobDocente,
            id: 'job-otro',
            userId: 'otro-docente-uuid-999',
        };
        $activeAiGenerations.set([mockOtroDocenteJob]);
        $userProfile.set(mockDocenteUser);
        $authStatus.set('AUTHENTICATED');

        const html = renderToStaticMarkup(<AiGenerationWidget currentPath="/docente/cursos" />);
        expect(html).toBe('');
    });

    it('5. Se renderiza exitosamente en ruta docente con docente autenticado y trabajos propios', () => {
        $activeAiGenerations.set([mockJobDocente]);
        $userProfile.set(mockDocenteUser);
        $authStatus.set('AUTHENTICATED');

        const html = renderToStaticMarkup(<AiGenerationWidget currentPath="/docente/cursos" />);
        expect(html).not.toBe('');
        expect(html).toContain('Prueba de Algoritmos');
        expect(html).toContain('Generando preguntas...');
    });
});
