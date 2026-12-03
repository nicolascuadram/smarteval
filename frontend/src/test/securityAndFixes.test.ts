import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    GET as getConfigIa,
    PUT as putConfigIa,
    POST as postConfigIa,
} from '../pages/api/admin/config-ia';
import { GET as getDocenteMetricas } from '../pages/api/docente/metricas';
import { getAuthenticatedUser, getAuthenticatedUserProfile } from '../utils/serverAuth';
import { getAdminClient } from '../utils/supabase';
import { FileService } from '../services/academic/FileService';

vi.mock('../utils/serverAuth', () => ({
    getAuthenticatedUser: vi.fn(),
    getAuthenticatedUserProfile: vi.fn(),
    extractToken: vi.fn(),
}));

vi.mock('../utils/supabase', () => ({
    getAdminClient: vi.fn(),
    supabase: {
        from: vi.fn(),
        storage: {
            from: vi.fn(),
        },
    },
}));

vi.mock('../utils/ai-service', () => ({
    getAiServiceUrl: () => 'http://ai-service.test:8000',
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

describe('Seguridad y Correcciones Sub-ola 4A (SEC-01, SEC-02, UX-04.1)', () => {
    const mockFetch = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubGlobal('fetch', mockFetch);
        process.env.INTERNAL_ADMIN_KEY = 'secret-internal-key-4a';
    });

    describe('SEC-01: /api/admin/config-ia (GET, PUT, POST)', () => {
        it('debe retornar 401 en GET, PUT y POST si no hay sesión autenticada', async () => {
            (getAuthenticatedUserProfile as any).mockResolvedValue(null);

            const getRes = await getConfigIa(
                createApiContext(new Request('http://localhost:3000/api/admin/config-ia', { method: 'GET' }))
            );
            expect(getRes.status).toBe(401);

            const putRes = await putConfigIa(
                createApiContext(
                    new Request('http://localhost:3000/api/admin/config-ia', {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ model: 'gpt-4o' }),
                    })
                )
            );
            expect(putRes.status).toBe(401);

            const postRes = await postConfigIa(
                createApiContext(
                    new Request('http://localhost:3000/api/admin/config-ia?action=validate-key', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({}),
                    })
                )
            );
            expect(postRes.status).toBe(401);
            expect(mockFetch).not.toHaveBeenCalled();
        });

        it('debe retornar 403 en GET, PUT y POST para usuarios con rol DOCENTE o ESTUDIANTE', async () => {
            for (const rol of ['DOCENTE', 'ESTUDIANTE'] as const) {
                (getAuthenticatedUserProfile as any).mockResolvedValue({
                    user: { id: `user-${rol.toLowerCase()}` },
                    rol,
                });

                const getRes = await getConfigIa(
                    createApiContext(new Request('http://localhost:3000/api/admin/config-ia', { method: 'GET' }))
                );
                expect(getRes.status).toBe(403);

                const putRes = await putConfigIa(
                    createApiContext(
                        new Request('http://localhost:3000/api/admin/config-ia', {
                            method: 'PUT',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ model: 'gpt-4o' }),
                        })
                    )
                );
                expect(putRes.status).toBe(403);

                const postRes = await postConfigIa(
                    createApiContext(
                        new Request('http://localhost:3000/api/admin/config-ia?action=validate-key', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({}),
                        })
                    )
                );
                expect(postRes.status).toBe(403);
            }
            expect(mockFetch).not.toHaveBeenCalled();
        });

        it('debe retornar 200 en GET, PUT y POST para rol ADMIN enviando cabecera X-Internal-Admin-Key', async () => {
            (getAuthenticatedUserProfile as any).mockResolvedValue({
                user: { id: 'admin-1' },
                rol: 'ADMIN',
            });

            mockFetch.mockResolvedValue({
                status: 200,
                json: async () => ({ ok: true }),
            });

            const getRes = await getConfigIa(
                createApiContext(new Request('http://localhost:3000/api/admin/config-ia', { method: 'GET' }))
            );
            expect(getRes.status).toBe(200);
            expect(mockFetch).toHaveBeenLastCalledWith(
                'http://ai-service.test:8000/api/v1/admin/config',
                expect.objectContaining({
                    headers: { 'X-Internal-Admin-Key': 'secret-internal-key-4a' },
                })
            );

            const putRes = await putConfigIa(
                createApiContext(
                    new Request('http://localhost:3000/api/admin/config-ia', {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ model: 'gpt-4o' }),
                    })
                )
            );
            expect(putRes.status).toBe(200);
            expect(mockFetch).toHaveBeenLastCalledWith(
                'http://ai-service.test:8000/api/v1/admin/config',
                expect.objectContaining({
                    method: 'PUT',
                    headers: {
                        'X-Internal-Admin-Key': 'secret-internal-key-4a',
                        'Content-Type': 'application/json',
                    },
                })
            );

            const postRes = await postConfigIa(
                createApiContext(
                    new Request('http://localhost:3000/api/admin/config-ia?action=validate-key', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ api_key: 'sk-test' }),
                    })
                )
            );
            expect(postRes.status).toBe(200);
            expect(mockFetch).toHaveBeenLastCalledWith(
                'http://ai-service.test:8000/api/v1/admin/validate-key',
                expect.objectContaining({
                    method: 'POST',
                    headers: {
                        'X-Internal-Admin-Key': 'secret-internal-key-4a',
                        'Content-Type': 'application/json',
                    },
                })
            );
        });
    });

    describe('SEC-02: /api/docente/metricas', () => {
        function setupAdminClientRole(rol: 'ESTUDIANTE' | 'DOCENTE' | 'ADMIN') {
            const fromMock = vi.fn((table: string) => {
                if (table === 'tabla_usuario') {
                    return {
                        select: vi.fn().mockReturnValue({
                            eq: vi.fn().mockReturnValue({
                                single: vi.fn().mockResolvedValue({
                                    data: { id: 'caller-id', rol },
                                    error: null,
                                }),
                            }),
                        }),
                    };
                }
                return {
                    select: vi.fn().mockReturnValue({
                        eq: vi.fn().mockResolvedValue({ data: [], error: null }),
                    }),
                };
            });
            (getAdminClient as any).mockReturnValue({ from: fromMock });
        }

        it('debe retornar 403 cuando un usuario ESTUDIANTE consulta /api/docente/metricas', async () => {
            (getAuthenticatedUser as any).mockResolvedValue({ id: 'est-1' });
            setupAdminClientRole('ESTUDIANTE');

            const res = await getDocenteMetricas(
                createApiContext(new Request('http://localhost:3000/api/docente/metricas', { method: 'GET' }))
            );

            expect(res.status).toBe(403);
            const data = await res.json();
            expect(data.error).toContain('Acceso denegado');
        });

        it('debe retornar 200 cuando un DOCENTE o ADMIN consulta /api/docente/metricas', async () => {
            for (const rol of ['DOCENTE', 'ADMIN'] as const) {
                (getAuthenticatedUser as any).mockResolvedValue({ id: `user-${rol.toLowerCase()}` });
                setupAdminClientRole(rol);

                const res = await getDocenteMetricas(
                    createApiContext(new Request('http://localhost:3000/api/docente/metricas', { method: 'GET' }))
                );

                expect(res.status).toBe(200);
                const data = await res.json();
                expect(data).toHaveProperty('kpis');
                expect(data).toHaveProperty('origenes');
            }
        });
    });

    describe('UX-04.1: FileService validación de fecha PROGRAMADO', () => {
        it('debe rechazar archivo PROGRAMADO sin fecha_disponibilidad', async () => {
            const fakeFile = new File(['contenido'], 'guia.pdf', { type: 'application/pdf' });

            await expect(
                FileService.uploadPhysicalFile(fakeFile, {
                    ref_evaluacion: 'eval-1',
                    ref_gestor: 'doc-1',
                    tipo_documento: 'DOCUMENTO',
                    estado_visibilidad: 'PROGRAMADO',
                    fecha_disponibilidad: null,
                })
            ).rejects.toThrow('Debes indicar una fecha y hora de disponibilidad para programar la publicación.');
        });

        it('debe rechazar archivo PROGRAMADO con fecha_disponibilidad en el pasado (< Date.now())', async () => {
            const pastDate = new Date(Date.now() - 60_000).toISOString();

            await expect(
                FileService.registerExternalMedia({
                    ref_evaluacion: 'eval-1',
                    ref_gestor: 'doc-1',
                    nombre: 'Video de repaso',
                    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
                    estado_visibilidad: 'PROGRAMADO',
                    fecha_disponibilidad: pastDate,
                })
            ).rejects.toThrow('La fecha y hora programada debe ser estrictamente futura.');
        });
    });
});
