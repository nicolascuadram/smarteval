import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Notificacion } from '@core/types/database.types';

const mockEq = vi.fn();
const mockDelete = vi.fn(() => ({ eq: mockEq }));
const mockOrder = vi.fn();
const mockSelectEq = vi.fn(() => ({ order: mockOrder }));
const mockSelect = vi.fn((_query?: string) => ({ eq: mockSelectEq }));
const mockUpdateEq = vi.fn();
const mockUpdate = vi.fn(() => ({ eq: mockUpdateEq }));

vi.mock('../utils/supabase', () => ({
    supabase: {
        from: vi.fn(() => ({
            select: mockSelect,
            update: mockUpdate,
            delete: mockDelete,
        })),
    },
}));

import { NotificationService } from '@services/NotificationService';
import {
    markNotificationReadBeforeNavigate,
    resolveNotificationCtaLabel,
    resolveNotificationDestination,
} from '@components/notificaciones/notificationHelpers';

function buildNotif(overrides: Partial<Notificacion> = {}): Notificacion {
    return {
        id: 'notif-1',
        ref_usuario: 'user-1',
        tipo_evento: 'MATERIAL_PUBLICADO',
        url_destino: '',
        titulo: 'Título de prueba',
        mensaje: 'Mensaje de prueba',
        leido: false,
        created_at: '2026-12-03T12:00:00Z',
        updated_at: '2026-12-03T12:00:00Z',
        ...overrides,
    };
}

describe('notificationHelpers & NotificationService', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('resolveNotificationDestination', () => {
        it('prioriza url_destino explícito cuando es distinto de /', () => {
            const notif = buildNotif({
                url_destino: '/docente/curso/c1/evaluacion/e1/plantilla?tipo=PRUEBA&archivoId=a1',
                ref_evaluacion: 'e1',
            });
            expect(resolveNotificationDestination(notif, 'DOCENTE')).toBe(
                '/docente/curso/c1/evaluacion/e1/plantilla?tipo=PRUEBA&archivoId=a1'
            );
        });

        it('usa slug_url en estudiante cuando url_destino está vacío o es /', () => {
            const notif = buildNotif({
                url_destino: '/',
                ref_evaluacion: 'eval-uuid',
                evaluacion: {
                    id: 'eval-uuid',
                    titulo: 'Certamen 1',
                    slug_url: 'certamen-1-slug',
                    ref_curso: 'c1',
                } as any,
            });
            expect(resolveNotificationDestination(notif, 'ESTUDIANTE')).toBe('/e/certamen-1-slug');
        });

        it('usa ref_evaluacion o /estudiante como fallbacks en estudiante', () => {
            expect(
                resolveNotificationDestination(
                    buildNotif({ url_destino: '', ref_evaluacion: 'eval-uuid' }),
                    'ESTUDIANTE'
                )
            ).toBe('/e/eval-uuid');

            expect(
                resolveNotificationDestination(buildNotif({ url_destino: '' }), 'ESTUDIANTE')
            ).toBe('/estudiante');
        });

        it('resuelve fallbacks jerárquicos en docente', () => {
            expect(
                resolveNotificationDestination(
                    buildNotif({ url_destino: '/', ref_curso: 'c1', ref_evaluacion: 'e1' }),
                    'DOCENTE'
                )
            ).toBe('/docente/curso/c1/evaluacion/e1');

            expect(
                resolveNotificationDestination(
                    buildNotif({ url_destino: '', ref_curso: 'c1' }),
                    'DOCENTE'
                )
            ).toBe('/docente/curso/c1/evaluaciones');

            expect(
                resolveNotificationDestination(buildNotif({ url_destino: '' }), 'DOCENTE')
            ).toBe('/docente/cursos');
        });
    });

    describe('resolveNotificationCtaLabel', () => {
        it('retorna etiquetas descriptivas para los 7 tipos de evento', () => {
            expect(
                resolveNotificationCtaLabel(buildNotif({ tipo_evento: 'GESTOR_ASIGNADO' }), 'ESTUDIANTE')
            ).toBe('Ir al panel del curso');

            expect(
                resolveNotificationCtaLabel(
                    buildNotif({ tipo_evento: 'IA_GENERACION_COMPLETA' }),
                    'DOCENTE'
                )
            ).toBe('Abrir en editor');

            expect(
                resolveNotificationCtaLabel(
                    buildNotif({
                        tipo_evento: 'IA_GENERACION_ERROR',
                        url_destino: '/docente/curso/c1/evaluacion/e1/generar-ia',
                    }),
                    'DOCENTE'
                )
            ).toBe('Reintentar generación IA');

            expect(
                resolveNotificationCtaLabel(
                    buildNotif({
                        tipo_evento: 'IA_GENERACION_ERROR',
                        url_destino: '/docente/curso/c1/evaluacion/e1',
                    }),
                    'DOCENTE'
                )
            ).toBe('Ver evaluación');

            expect(
                resolveNotificationCtaLabel(buildNotif({ tipo_evento: 'PAUTA_PUBLICADA' }), 'ESTUDIANTE')
            ).toBe('Ver pauta');

            expect(
                resolveNotificationCtaLabel(buildNotif({ tipo_evento: 'MATERIAL_PUBLICADO' }), 'ESTUDIANTE')
            ).toBe('Ver material');

            expect(
                resolveNotificationCtaLabel(buildNotif({ tipo_evento: 'EVALUACION_INICIADA' }), 'ESTUDIANTE')
            ).toBe('Ver evaluación');

            expect(
                resolveNotificationCtaLabel(
                    buildNotif({
                        tipo_evento: 'AVISO_DOCENTE',
                        url_destino: '/estudiante/notificaciones',
                    }),
                    'ESTUDIANTE'
                )
            ).toBe('Ver aviso');

            expect(
                resolveNotificationCtaLabel(
                    buildNotif({
                        tipo_evento: 'AVISO_DOCENTE',
                        url_destino: '',
                        ref_evaluacion: 'eval-1',
                    }),
                    'ESTUDIANTE'
                )
            ).toBe('Ver evaluación');

            expect(
                resolveNotificationCtaLabel(
                    buildNotif({
                        tipo_evento: 'AVISO_DOCENTE',
                        url_destino: '/otra-ruta',
                    }),
                    'ESTUDIANTE'
                )
            ).toBe('Ver detalle');
        });
    });

    describe('markNotificationReadBeforeNavigate', () => {
        it('espera a que markAsRead termine antes de resolver', async () => {
            let resolved = false;
            mockUpdateEq.mockImplementation(
                () =>
                    new Promise((resolve) => {
                        setTimeout(() => {
                            resolved = true;
                            resolve({ error: null });
                        }, 20);
                    })
            );

            await markNotificationReadBeforeNavigate('notif-abc', 500);
            expect(resolved).toBe(true);
            expect(mockUpdateEq).toHaveBeenCalledWith('id', 'notif-abc');
        });

        it('no bloquea navegación si markAsRead falla o excede el timeout', async () => {
            mockUpdateEq.mockRejectedValueOnce(new Error('Network error'));
            await expect(markNotificationReadBeforeNavigate('notif-err', 200)).resolves.toBeUndefined();

            mockUpdateEq.mockImplementationOnce(() => new Promise(() => {}));
            await expect(markNotificationReadBeforeNavigate('notif-slow', 30)).resolves.toBeUndefined();
        });
    });

    describe('NotificationService.getNotifications & deleteNotification', () => {
        it('incluye slug_url al consultar notificaciones', async () => {
            mockOrder.mockResolvedValueOnce({ data: [], error: null });
            await NotificationService.getNotifications('user-1');

            expect(mockSelect).toHaveBeenCalledTimes(1);
            const selectQuery = String(mockSelect.mock.calls[0]?.[0] ?? '');
            expect(selectQuery).toContain('slug_url');
            expect(mockSelectEq).toHaveBeenCalledWith('ref_usuario', 'user-1');
        });

        it('elimina una notificación por id y propaga errores de Supabase', async () => {
            mockEq.mockResolvedValueOnce({ error: null });
            await expect(NotificationService.deleteNotification('notif-123')).resolves.toBeUndefined();
            expect(mockDelete).toHaveBeenCalledTimes(1);
            expect(mockEq).toHaveBeenCalledWith('id', 'notif-123');

            mockEq.mockResolvedValueOnce({ error: { message: 'RLS denied' } });
            await expect(NotificationService.deleteNotification('notif-999')).rejects.toThrow('RLS denied');
        });
    });
});
