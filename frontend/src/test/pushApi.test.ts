import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GET as getVapidPublicKey } from '../pages/api/push/vapid-public-key';
import { POST as postSubscribe } from '../pages/api/push/subscribe';
import { POST as postUnsubscribe } from '../pages/api/push/unsubscribe';
import { POST as postMarkRead } from '../pages/api/notificaciones/mark-read';
import { POST as postDispatch } from '../pages/api/notificaciones/dispatch';
import {
    GET as getCronScheduled,
    POST as postCronScheduled,
} from '../pages/api/notificaciones/cron-scheduled';
import {
    GET as getDiagnosticoPush,
    POST as postDiagnosticoPush,
} from '../pages/api/push/diagnostico';

import { getAuthenticatedUser, getAuthenticatedUserProfile } from '../utils/serverAuth';
import { getAdminClient } from '../utils/supabase';
import { NotificationDispatcherService } from '../services/NotificationDispatcherService';

vi.mock('../utils/serverAuth', () => ({
    getAuthenticatedUser: vi.fn(),
    getAuthenticatedUserProfile: vi.fn(),
    extractToken: vi.fn(),
}));

vi.mock('../utils/supabase', () => ({
    getAdminClient: vi.fn(),
    supabase: {
        auth: {
            getUser: vi.fn(),
        },
    },
}));

vi.mock('../services/NotificationDispatcherService', () => ({
    NotificationDispatcherService: {
        dispatch: vi.fn(),
        processScheduledFiles: vi.fn(),
    },
}));

function createApiContext(request: Request): any {
    return {
        request,
        url: new URL(request.url),
        params: {},
        props: {},
        cookies: {} as any,
        redirect: vi.fn() as any,
        locals: {} as any,
        clientAddress: '127.0.0.1',
    };
}

describe('Pruebas de Integración de Endpoints Push y Notificaciones', () => {
    let mockFrom: ReturnType<typeof vi.fn>;
    let mockUpsert: ReturnType<typeof vi.fn>;
    let mockDeleteEq2: ReturnType<typeof vi.fn>;
    let mockDeleteEq: ReturnType<typeof vi.fn>;
    let mockDelete: ReturnType<typeof vi.fn>;
    let mockSelectEq: ReturnType<typeof vi.fn>;
    let mockSelect: ReturnType<typeof vi.fn>;
    let mockUpdateEq2: ReturnType<typeof vi.fn>;
    let mockUpdateEq1: ReturnType<typeof vi.fn>;
    let mockUpdate: ReturnType<typeof vi.fn>;
    let mockMaybeSingle: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        vi.clearAllMocks();

        mockUpsert = vi.fn().mockResolvedValue({ error: null });
        mockDeleteEq2 = vi.fn().mockResolvedValue({ error: null });
        mockDeleteEq = vi.fn().mockReturnValue({ eq: mockDeleteEq2 });
        mockDelete = vi.fn().mockReturnValue({ eq: mockDeleteEq });
        mockSelectEq = vi.fn().mockResolvedValue({
            data: [
                {
                    id: 'sub-1',
                    endpoint: 'https://fcm.googleapis.com/fcm/send/diag-1',
                    user_agent: 'Android Chrome PWA',
                    created_at: '2026-10-21T12:00:00Z',
                },
            ],
            error: null,
        });
        mockSelect = vi.fn().mockReturnValue({ eq: mockSelectEq });

        mockUpdateEq2 = vi.fn().mockResolvedValue({ error: null });
        mockUpdateEq1 = vi.fn().mockReturnValue({ eq: mockUpdateEq2 });
        mockUpdate = vi.fn().mockReturnValue({ eq: mockUpdateEq1 });
        mockMaybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });

        mockFrom = vi.fn((table: string) => {
            if (table === 'tabla_push_subscription') {
                return {
                    upsert: mockUpsert,
                    delete: mockDelete,
                    select: mockSelect,
                };
            }
            if (table === 'tabla_notificacion') {
                return {
                    update: mockUpdate,
                };
            }
            if (table === 'tabla_gestor_curso' || table === 'tabla_evaluacion') {
                return {
                    select: vi.fn().mockReturnValue({
                        eq: vi.fn().mockReturnValue({
                            eq: vi.fn().mockReturnValue({ maybeSingle: mockMaybeSingle }),
                            maybeSingle: mockMaybeSingle,
                        }),
                    }),
                };
            }
            return {
                upsert: vi.fn().mockResolvedValue({ error: null }),
                delete: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }),
                update: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }) }),
            };
        });

        (getAdminClient as any).mockReturnValue({
            from: mockFrom,
        });
    });

    describe('1. GET /api/push/vapid-public-key', () => {
        it('debe retornar { publicKey: string } con HTTP 200 cuando la clave está configurada', async () => {
            process.env.VAPID_PUBLIC_KEY = 'BEl62iUYgUivxIkv69yViEuiBIa...';

            const req = new Request('http://localhost:3000/api/push/vapid-public-key');
            const res = await getVapidPublicKey(createApiContext(req));

            expect(res.status).toBe(200);
            expect(res.headers.get('Content-Type')).toBe('application/json');

            const data = await res.json();
            expect(data).toEqual({ publicKey: 'BEl62iUYgUivxIkv69yViEuiBIa...' });
        });

        it('debe retornar HTTP 500 si la clave VAPID pública no está configurada', async () => {
            const originalKey = process.env.VAPID_PUBLIC_KEY;
            delete process.env.VAPID_PUBLIC_KEY;
            delete (process.env as any).PUBLIC_VAPID_KEY;

            const req = new Request('http://localhost:3000/api/push/vapid-public-key');
            const res = await getVapidPublicKey(createApiContext(req));

            expect(res.status).toBe(500);
            const data = await res.json();
            expect(data.error).toContain('no configurada');

            process.env.VAPID_PUBLIC_KEY = originalKey;
        });
    });

    describe('2. POST /api/push/subscribe', () => {
        it('debe responder 401 si no hay usuario autenticado', async () => {
            (getAuthenticatedUser as any).mockResolvedValue(null);

            const req = new Request('http://localhost:3000/api/push/subscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ subscription: {} }),
            });

            const res = await postSubscribe(createApiContext(req));

            expect(res.status).toBe(401);
            const data = await res.json();
            expect(data.error).toContain('No autorizado');
        });

        it('debe responder 400 si el payload PushSubscription está incompleto', async () => {
            (getAuthenticatedUser as any).mockResolvedValue({ id: 'user-valid-1' });

            const incompletePayloads = [
                {}, // sin subscription
                { subscription: { endpoint: 'https://push.com/ep' } }, // sin keys
                { subscription: { endpoint: 'https://push.com/ep', keys: { p256dh: 'p256' } } }, // falta auth
            ];

            for (const body of incompletePayloads) {
                const req = new Request('http://localhost:3000/api/push/subscribe', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body),
                });

                const res = await postSubscribe(createApiContext(req));
                expect(res.status).toBe(400);
                const data = await res.json();
                expect(data.error).toContain('inválida o incompleta');
            }
        });

        it('debe responder 200 y registrar la suscripción con upsert ante un payload completo', async () => {
            (getAuthenticatedUser as any).mockResolvedValue({ id: 'user-valid-1' });

            const validBody = {
                subscription: {
                    endpoint: 'https://fcm.googleapis.com/fcm/send/sample-endpoint',
                    keys: {
                        p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QT9t0PsmBQ',
                        auth: 'tBHItJI5svbpez7KI4CCXg',
                    },
                },
                userAgent: 'Mozilla/5.0 Test Browser',
            };

            const req = new Request('http://localhost:3000/api/push/subscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(validBody),
            });

            const res = await postSubscribe(createApiContext(req));

            expect(res.status).toBe(200);
            const data = await res.json();
            expect(data).toEqual({ success: true });

            expect(mockUpsert).toHaveBeenCalledTimes(1);
            const [upsertArg, upsertOptions] = mockUpsert.mock.calls[0];
            expect(upsertArg.ref_usuario).toBe('user-valid-1');
            expect(upsertArg.endpoint).toBe('https://fcm.googleapis.com/fcm/send/sample-endpoint');
            expect(upsertArg.p256dh).toBe('BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QT9t0PsmBQ');
            expect(upsertArg.auth).toBe('tBHItJI5svbpez7KI4CCXg');
            expect(upsertArg.user_agent).toBe('Mozilla/5.0 Test Browser');
            expect(upsertOptions).toEqual({ onConflict: 'endpoint' });
        });
    });

    describe('3. POST /api/push/unsubscribe', () => {
        it('debe responder 401 si no hay usuario autenticado (SEC-03)', async () => {
            (getAuthenticatedUser as any).mockResolvedValue(null);

            const req = new Request('http://localhost:3000/api/push/unsubscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ endpoint: 'https://fcm.googleapis.com/fcm/send/target-sub' }),
            });

            const res = await postUnsubscribe(createApiContext(req));

            expect(res.status).toBe(401);
            const data = await res.json();
            expect(data.error).toContain('No autorizado');
        });

        it('debe responder 400 si no se provee el endpoint', async () => {
            (getAuthenticatedUser as any).mockResolvedValue({ id: 'user-unsub-1' });

            const req = new Request('http://localhost:3000/api/push/unsubscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({}),
            });

            const res = await postUnsubscribe(createApiContext(req));

            expect(res.status).toBe(400);
            const data = await res.json();
            expect(data.error).toContain('Endpoint requerido');
        });

        it('debe responder 200 y eliminar la suscripción por endpoint y usuario autenticado', async () => {
            (getAuthenticatedUser as any).mockResolvedValue({ id: 'user-unsub-1' });

            const req = new Request('http://localhost:3000/api/push/unsubscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ endpoint: 'https://fcm.googleapis.com/fcm/send/target-sub' }),
            });

            const res = await postUnsubscribe(createApiContext(req));

            expect(res.status).toBe(200);
            const data = await res.json();
            expect(data).toEqual({ success: true });

            expect(mockDelete).toHaveBeenCalled();
            expect(mockDeleteEq).toHaveBeenCalledWith('endpoint', 'https://fcm.googleapis.com/fcm/send/target-sub');
            expect(mockDeleteEq2).toHaveBeenCalledWith('ref_usuario', 'user-unsub-1');
        });
    });

    describe('4. POST /api/notificaciones/mark-read', () => {
        it('debe responder 401 si no hay usuario autenticado', async () => {
            (getAuthenticatedUser as any).mockResolvedValue(null);

            const req = new Request('http://localhost:3000/api/notificaciones/mark-read', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ all: true }),
            });

            const res = await postMarkRead(createApiContext(req));

            expect(res.status).toBe(401);
            const data = await res.json();
            expect(data.error).toContain('No autorizado');
        });

        it('debe marcar individualmente por ID con HTTP 200', async () => {
            (getAuthenticatedUser as any).mockResolvedValue({ id: 'user-reader-1' });

            const req = new Request('http://localhost:3000/api/notificaciones/mark-read', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: 'notif-uuid-123' }),
            });

            const res = await postMarkRead(createApiContext(req));

            expect(res.status).toBe(200);
            const data = await res.json();
            expect(data).toEqual({ success: true });

            expect(mockUpdate).toHaveBeenCalledWith(
                expect.objectContaining({ leido: true })
            );
            expect(mockUpdateEq1).toHaveBeenCalledWith('id', 'notif-uuid-123');
            expect(mockUpdateEq2).toHaveBeenCalledWith('ref_usuario', 'user-reader-1');
        });

        it('debe marcar en lote con all: true con HTTP 200', async () => {
            (getAuthenticatedUser as any).mockResolvedValue({ id: 'user-reader-1' });

            const req = new Request('http://localhost:3000/api/notificaciones/mark-read', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ all: true }),
            });

            const res = await postMarkRead(createApiContext(req));

            expect(res.status).toBe(200);
            const data = await res.json();
            expect(data).toEqual({ success: true });

            expect(mockUpdate).toHaveBeenCalledWith(
                expect.objectContaining({ leido: true })
            );
            expect(mockUpdateEq1).toHaveBeenCalledWith('ref_usuario', 'user-reader-1');
            expect(mockUpdateEq2).toHaveBeenCalledWith('leido', false);
        });

        it('debe responder 400 si no se especifica ni "id" ni "all: true"', async () => {
            (getAuthenticatedUser as any).mockResolvedValue({ id: 'user-reader-1' });

            const req = new Request('http://localhost:3000/api/notificaciones/mark-read', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({}),
            });

            const res = await postMarkRead(createApiContext(req));

            expect(res.status).toBe(400);
            const data = await res.json();
            expect(data.error).toContain('Debe especificarse "id" o "all: true"');
        });
    });

    describe('5. POST /api/notificaciones/dispatch', () => {
        it('debe responder 401 si no está autenticado', async () => {
            (getAuthenticatedUserProfile as any).mockResolvedValue(null);

            const req = new Request('http://localhost:3000/api/notificaciones/dispatch', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ tipo_evento: 'PAUTA_PUBLICADA' }),
            });

            const res = await postDispatch(createApiContext(req));

            expect(res.status).toBe(401);
            const data = await res.json();
            expect(data.error).toContain('No autorizado');
        });

        it('debe responder 403 cuando un ESTUDIANTE no gestor intenta despachar notificaciones (SEC-03)', async () => {
            (getAuthenticatedUserProfile as any).mockResolvedValue({
                user: { id: 'est-no-gestor' },
                rol: 'ESTUDIANTE',
            });
            mockMaybeSingle.mockResolvedValue({ data: null, error: null });

            const req = new Request('http://localhost:3000/api/notificaciones/dispatch', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    tipo_evento: 'PAUTA_PUBLICADA',
                    payload: { ref_curso: 'curso-123' },
                }),
            });

            const res = await postDispatch(createApiContext(req));

            expect(res.status).toBe(403);
            const data = await res.json();
            expect(data.error).toContain('Acceso denegado');
            expect(NotificationDispatcherService.dispatch).not.toHaveBeenCalled();
        });

        it('debe responder 400 si falta el campo tipo_evento', async () => {
            (getAuthenticatedUserProfile as any).mockResolvedValue({
                user: { id: 'docente-auth-1' },
                rol: 'DOCENTE',
            });

            const req = new Request('http://localhost:3000/api/notificaciones/dispatch', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ payload: {} }),
            });

            const res = await postDispatch(createApiContext(req));

            expect(res.status).toBe(400);
            const data = await res.json();
            expect(data.error).toContain('campo tipo_evento es obligatorio');
        });

        it('debe enriquecer el payload con ref_emisor del usuario y despachar con HTTP 200', async () => {
            (getAuthenticatedUserProfile as any).mockResolvedValue({
                user: { id: 'docente-auth-1' },
                rol: 'DOCENTE',
            });
            (NotificationDispatcherService.dispatch as any).mockResolvedValue({
                success: true,
                count: 5,
                pushSent: 3,
            });

            const req = new Request('http://localhost:3000/api/notificaciones/dispatch', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    tipo_evento: 'PAUTA_PUBLICADA',
                    payload: {
                        ref_evaluacion: 'eval-789',
                    },
                }),
            });

            const res = await postDispatch(createApiContext(req));

            expect(res.status).toBe(200);
            const data = await res.json();
            expect(data).toEqual({
                success: true,
                count: 5,
                pushSent: 3,
            });

            expect(NotificationDispatcherService.dispatch).toHaveBeenCalledWith({
                tipo_evento: 'PAUTA_PUBLICADA',
                payload: {
                    ref_evaluacion: 'eval-789',
                    ref_emisor: 'docente-auth-1',
                },
            });
        });
    });

    describe('6. GET y POST /api/notificaciones/cron-scheduled', () => {
        it('debe ejecutar processScheduledFiles en GET y retornar HTTP 200', async () => {
            (NotificationDispatcherService.processScheduledFiles as any).mockResolvedValue({
                success: true,
                processed: 2,
                notificationsSent: 6,
                pushSent: 4,
            });

            const req = new Request('http://localhost:3000/api/notificaciones/cron-scheduled', {
                method: 'GET',
            });
            const res = await getCronScheduled(createApiContext(req));

            expect(res.status).toBe(200);
            const data = await res.json();
            expect(data).toEqual({
                success: true,
                processed: 2,
                notificationsSent: 6,
                pushSent: 4,
            });
            expect(NotificationDispatcherService.processScheduledFiles).toHaveBeenCalledTimes(1);
        });

        it('debe ejecutar processScheduledFiles en POST y retornar HTTP 200', async () => {
            (NotificationDispatcherService.processScheduledFiles as any).mockResolvedValue({
                success: true,
                processed: 0,
                notificationsSent: 0,
                pushSent: 0,
            });

            const req = new Request('http://localhost:3000/api/notificaciones/cron-scheduled', {
                method: 'POST',
            });
            const res = await postCronScheduled(createApiContext(req));

            expect(res.status).toBe(200);
            const data = await res.json();
            expect(data).toEqual({
                success: true,
                processed: 0,
                notificationsSent: 0,
                pushSent: 0,
            });
            expect(NotificationDispatcherService.processScheduledFiles).toHaveBeenCalledTimes(1);
        });
    });

    describe('7. GET y POST /api/push/diagnostico', () => {
        it('debe responder 401 en GET si no hay sesión activa', async () => {
            (getAuthenticatedUser as any).mockResolvedValue(null);

            const req = new Request('http://localhost:3000/api/push/diagnostico', {
                method: 'GET',
            });
            const res = await getDiagnosticoPush(createApiContext(req));

            expect(res.status).toBe(401);
            const data = await res.json();
            expect(data.error).toContain('No autorizado');
        });

        it('debe responder 200 en GET con el diagnóstico de suscripciones del usuario autenticado', async () => {
            process.env.VAPID_PUBLIC_KEY = 'pub-key-diag';
            process.env.VAPID_PRIVATE_KEY = 'priv-key-diag';
            (getAuthenticatedUser as any).mockResolvedValue({ id: 'user-diag-1' });

            const req = new Request('http://localhost:3000/api/push/diagnostico', {
                method: 'GET',
            });
            const res = await getDiagnosticoPush(createApiContext(req));

            expect(res.status).toBe(200);
            const data = await res.json();
            expect(data).toEqual({
                authenticated: true,
                userId: 'user-diag-1',
                vapidConfigured: true,
                subscriptionsCount: 1,
                subscriptions: [
                    {
                        id: 'sub-1',
                        endpoint: 'https://fcm.googleapis.com/fcm/send/diag-1',
                        user_agent: 'Android Chrome PWA',
                        created_at: '2026-10-21T12:00:00Z',
                    },
                ],
            });
            expect(mockSelectEq).toHaveBeenCalledWith('ref_usuario', 'user-diag-1');
        });

        it('debe responder 401 en POST si no hay sesión activa', async () => {
            (getAuthenticatedUserProfile as any).mockResolvedValue(null);

            const req = new Request('http://localhost:3000/api/push/diagnostico', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({}),
            });
            const res = await postDiagnosticoPush(createApiContext(req));

            expect(res.status).toBe(401);
            const data = await res.json();
            expect(data.error).toContain('No autorizado');
        });

        it('debe responder 200 en POST y despachar notificación de prueba al usuario objetivo', async () => {
            (getAuthenticatedUserProfile as any).mockResolvedValue({
                user: { id: 'user-diag-1' },
                rol: 'DOCENTE',
            });
            (NotificationDispatcherService.dispatch as any).mockResolvedValue({
                success: true,
                count: 1,
                pushSent: 1,
            });

            const req = new Request('http://localhost:3000/api/push/diagnostico', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    titulo: 'Test Push Android',
                    mensaje: 'Verificación de entrega inmediata',
                }),
            });
            const res = await postDiagnosticoPush(createApiContext(req));

            expect(res.status).toBe(200);
            const data = await res.json();
            expect(data).toEqual({
                success: true,
                count: 1,
                pushSent: 1,
            });
            expect(NotificationDispatcherService.dispatch).toHaveBeenCalledWith({
                tipo_evento: 'AVISO_DOCENTE',
                payload: {
                    targetUserId: 'user-diag-1',
                    ref_emisor: 'user-diag-1',
                    titulo: 'Test Push Android',
                    mensaje: 'Verificación de entrega inmediata',
                    url_destino: '/docente/notificaciones',
                },
            });
        });
    });
});
