import { describe, it, expect, vi, beforeEach } from 'vitest';
import webpush from 'web-push';
import {
    NotificationDispatcherService,
    type DispatchParams,
    type NotificationEventType,
} from '../services/NotificationDispatcherService';
import { getAdminClient } from '../utils/supabase';

vi.mock('web-push', () => {
    return {
        default: {
            setVapidDetails: vi.fn(),
            sendNotification: vi.fn().mockResolvedValue({ statusCode: 201 }),
        },
    };
});

vi.mock('../utils/supabase', () => {
    return {
        getAdminClient: vi.fn(),
        supabase: {
            auth: {
                getUser: vi.fn(),
            },
        },
    };
});

describe('NotificationDispatcherService', () => {
    let mockInsert: ReturnType<typeof vi.fn>;
    let mockDeleteIn: ReturnType<typeof vi.fn>;
    let mockDelete: ReturnType<typeof vi.fn>;
    let mockFrom: ReturnType<typeof vi.fn>;
    let dbState: {
        evaluacion: any;
        suscripciones: any[];
        cursoEstudiantes: any[];
        controlAcceso: any[];
        usuarios: any[];
        pushSubs: any[];
    };

    beforeEach(() => {
        vi.clearAllMocks();
        process.env.VAPID_PUBLIC_KEY = 'test_vapid_public_key';
        process.env.VAPID_PRIVATE_KEY = 'test_vapid_private_key';
        process.env.VAPID_SUBJECT = 'mailto:test@smarteval.cl';

        dbState = {
            evaluacion: {
                id: 'eval-123',
                titulo: 'Certamen 1 de Algoritmos',
                ref_curso: 'curso-abc',
                slug_url: 'certamen-1-algoritmos',
            },
            suscripciones: [
                { ref_usuario: 'student-1' },
                { ref_usuario: 'student-2' },
                { ref_usuario: 'docente-sender' },
            ],
            cursoEstudiantes: [],
            controlAcceso: [],
            usuarios: [],
            pushSubs: [
                {
                    endpoint: 'https://push.example.com/sub-1',
                    p256dh: 'p256dh-key-1',
                    auth: 'auth-key-1',
                    ref_usuario: 'student-1',
                },
                {
                    endpoint: 'https://push.example.com/sub-2',
                    p256dh: 'p256dh-key-2',
                    auth: 'auth-key-2',
                    ref_usuario: 'student-2',
                },
            ],
        };

        mockInsert = vi.fn().mockResolvedValue({ error: null });
        mockDeleteIn = vi.fn().mockResolvedValue({ error: null });
        mockDelete = vi.fn().mockReturnValue({ in: mockDeleteIn });

        mockFrom = vi.fn((table: string) => {
            if (table === 'tabla_evaluacion') {
                return {
                    select: vi.fn().mockReturnValue({
                        eq: vi.fn().mockReturnValue({
                            maybeSingle: vi.fn().mockImplementation(() =>
                                Promise.resolve({ data: dbState.evaluacion, error: null })
                            ),
                        }),
                    }),
                };
            }
            if (table === 'tabla_suscripcion') {
                return {
                    select: vi.fn().mockReturnValue({
                        eq: vi.fn().mockImplementation(() =>
                            Promise.resolve({ data: dbState.suscripciones, error: null })
                        ),
                    }),
                };
            }
            if (table === 'tabla_curso_estudiante') {
                return {
                    select: vi.fn().mockReturnValue({
                        eq: vi.fn().mockImplementation(() =>
                            Promise.resolve({ data: dbState.cursoEstudiantes, error: null })
                        ),
                    }),
                };
            }
            if (table === 'tabla_control_acceso') {
                return {
                    select: vi.fn().mockReturnValue({
                        eq: vi.fn().mockImplementation(() =>
                            Promise.resolve({ data: dbState.controlAcceso, error: null })
                        ),
                    }),
                };
            }
            if (table === 'tabla_usuario') {
                return {
                    select: vi.fn().mockReturnValue({
                        in: vi.fn().mockImplementation(() =>
                            Promise.resolve({ data: dbState.usuarios, error: null })
                        ),
                    }),
                };
            }
            if (table === 'tabla_notificacion') {
                return {
                    insert: mockInsert,
                };
            }
            if (table === 'tabla_push_subscription') {
                return {
                    select: vi.fn().mockReturnValue({
                        in: vi.fn().mockImplementation(() =>
                            Promise.resolve({ data: dbState.pushSubs, error: null })
                        ),
                    }),
                    delete: mockDelete,
                };
            }
            return {
                select: vi.fn().mockReturnThis(),
                eq: vi.fn().mockReturnThis(),
                in: vi.fn().mockReturnThis(),
                insert: vi.fn().mockResolvedValue({ error: null }),
                delete: vi.fn().mockReturnValue({ in: vi.fn().mockResolvedValue({ error: null }) }),
            };
        });

        (getAdminClient as any).mockReturnValue({
            from: mockFrom,
        });
    });

    describe('1. Catálogo Completo de Eventos y Resolución de Presentación', () => {
        it('debe resolver presentación y despachar PAUTA_PUBLICADA con slug_url en url_destino', async () => {
            const params: DispatchParams = {
                tipo_evento: 'PAUTA_PUBLICADA',
                payload: {
                    ref_evaluacion: 'eval-123',
                    docName: 'Pauta Oficial Final.pdf',
                    ref_emisor: 'docente-sender',
                },
            };

            const result = await NotificationDispatcherService.dispatch(params);

            expect(result.success).toBe(true);
            expect(result.count).toBe(2); // student-1 y student-2, excluyendo docente-sender
            expect(mockInsert).toHaveBeenCalledTimes(1);

            const inserted = mockInsert.mock.calls[0][0];
            expect(inserted).toHaveLength(2);
            expect(inserted[0].titulo).toBe('Pauta publicada: Pauta Oficial Final.pdf');
            expect(inserted[0].mensaje).toContain('Certamen 1 de Algoritmos');
            expect(inserted[0].url_destino).toBe('/e/certamen-1-algoritmos');
            expect(inserted[0].tipo_evento).toBe('PAUTA_PUBLICADA');
        });

        it('debe resolver presentación y despachar MATERIAL_PUBLICADO', async () => {
            const params: DispatchParams = {
                tipo_evento: 'MATERIAL_PUBLICADO',
                payload: {
                    ref_evaluacion: 'eval-123',
                    titulo_material: 'Guía de Árboles Binarios',
                    ref_emisor: 'docente-sender',
                },
            };

            const result = await NotificationDispatcherService.dispatch(params);

            expect(result.success).toBe(true);
            const inserted = mockInsert.mock.calls[0][0];
            expect(inserted[0].titulo).toBe('Nuevo material: Guía de Árboles Binarios');
            expect(inserted[0].mensaje).toContain('Se ha añadido nuevo material académico');
            expect(inserted[0].mensaje).toContain('Certamen 1 de Algoritmos');
            expect(inserted[0].url_destino).toBe('/e/certamen-1-algoritmos');
        });

        it('debe resolver presentación y despachar EVALUACION_INICIADA', async () => {
            const params: DispatchParams = {
                tipo_evento: 'EVALUACION_INICIADA',
                payload: {
                    ref_evaluacion: 'eval-123',
                    ref_emisor: 'docente-sender',
                },
            };

            const result = await NotificationDispatcherService.dispatch(params);

            expect(result.success).toBe(true);
            const inserted = mockInsert.mock.calls[0][0];
            expect(inserted[0].titulo).toBe('Evaluación iniciada');
            expect(inserted[0].mensaje).toContain('ha iniciado. Revisa los recursos y pautas');
            expect(inserted[0].url_destino).toBe('/e/certamen-1-algoritmos');
        });

        it('debe resolver presentación y despachar AVISO_DOCENTE', async () => {
            const params: DispatchParams = {
                tipo_evento: 'AVISO_DOCENTE',
                payload: {
                    ref_evaluacion: 'eval-123',
                    ref_emisor: 'docente-sender',
                },
            };

            const result = await NotificationDispatcherService.dispatch(params);

            expect(result.success).toBe(true);
            const inserted = mockInsert.mock.calls[0][0];
            expect(inserted[0].titulo).toBe('Nuevo aviso docente');
            expect(inserted[0].mensaje).toContain('comunicado en "Certamen 1 de Algoritmos"');
            expect(inserted[0].url_destino).toBe('/e/certamen-1-algoritmos');
        });

        it('debe resolver presentación y despachar IA_GENERACION_COMPLETA al gestor', async () => {
            dbState.pushSubs = [
                {
                    endpoint: 'https://push.example.com/sub-gestor',
                    p256dh: 'key-p256',
                    auth: 'key-auth',
                    ref_usuario: 'gestor-999',
                },
            ];

            const params: DispatchParams = {
                tipo_evento: 'IA_GENERACION_COMPLETA',
                payload: {
                    gestorId: 'gestor-999',
                    docName: 'Rúbrica de Proyecto 2',
                    ref_curso: 'curso-100',
                    ref_evaluacion: 'eval-200',
                },
            };

            const result = await NotificationDispatcherService.dispatch(params);

            expect(result.success).toBe(true);
            expect(result.count).toBe(1);
            const inserted = mockInsert.mock.calls[0][0];
            expect(inserted[0].ref_usuario).toBe('gestor-999');
            expect(inserted[0].titulo).toBe('Generación completada: Rúbrica de Proyecto 2');
            expect(inserted[0].mensaje).toContain('El asistente IA finalizó la estructuración');
            expect(inserted[0].url_destino).toBe('/docente/curso/curso-100/evaluacion/eval-200');
        });

        it('debe resolver presentación y despachar IA_GENERACION_ERROR con mensaje de causa', async () => {
            const params: DispatchParams = {
                tipo_evento: 'IA_GENERACION_ERROR',
                payload: {
                    gestorId: 'gestor-999',
                    docName: 'Pauta de Cotejo',
                    errorReason: 'Límite de cuota excedido en proveedor LLM',
                    ref_curso: 'curso-100',
                    ref_evaluacion: 'eval-200',
                },
            };

            const result = await NotificationDispatcherService.dispatch(params);

            expect(result.success).toBe(true);
            const inserted = mockInsert.mock.calls[0][0];
            expect(inserted[0].titulo).toBe('Error en generación IA: Pauta de Cotejo');
            expect(inserted[0].mensaje).toContain('Límite de cuota excedido en proveedor LLM');
            expect(inserted[0].url_destino).toBe(
                '/docente/curso/curso-100/evaluacion/eval-200/generar-ia'
            );
        });

        it('debe resolver presentación y despachar GESTOR_ASIGNADO', async () => {
            const params: DispatchParams = {
                tipo_evento: 'GESTOR_ASIGNADO',
                payload: {
                    gestorId: 'ayudante-456',
                },
            };

            const result = await NotificationDispatcherService.dispatch(params);

            expect(result.success).toBe(true);
            expect(result.count).toBe(1);
            const inserted = mockInsert.mock.calls[0][0];
            expect(inserted[0].ref_usuario).toBe('ayudante-456');
            expect(inserted[0].titulo).toBe('Asignación de ayudantía docente');
            expect(inserted[0].mensaje).toContain('asignado como gestor/ayudante');
            expect(inserted[0].url_destino).toBe('/docente/cursos');

            mockInsert.mockClear();
            const paramsWithCourse: DispatchParams = {
                tipo_evento: 'GESTOR_ASIGNADO',
                payload: {
                    gestorId: 'ayudante-456',
                    ref_curso: 'curso-789',
                },
            };
            await NotificationDispatcherService.dispatch(paramsWithCourse);
            const insertedWithCourse = mockInsert.mock.calls[0][0];
            expect(insertedWithCourse[0].url_destino).toBe('/docente/curso/curso-789/evaluaciones');
        });

        it('debe permitir sobreescribir título, mensaje y url_destino personalizados', async () => {
            const params: DispatchParams = {
                tipo_evento: 'AVISO_DOCENTE',
                payload: {
                    ref_evaluacion: 'eval-123',
                    titulo: 'Mensaje Urgente de Sala',
                    mensaje: 'La evaluación se rinde en el laboratorio 3.',
                    url_destino: '/custom/sala-3',
                    ref_emisor: 'docente-sender',
                },
            };

            const result = await NotificationDispatcherService.dispatch(params);

            expect(result.success).toBe(true);
            const inserted = mockInsert.mock.calls[0][0];
            expect(inserted[0].titulo).toBe('Mensaje Urgente de Sala');
            expect(inserted[0].mensaje).toBe('La evaluación se rinde en el laboratorio 3.');
            expect(inserted[0].url_destino).toBe('/custom/sala-3');
        });
    });

    describe('2. Exclusión del Emisor (ref_emisor)', () => {
        it('debe excluir al docente o gestor emisor para evitar que se auto-notifique', async () => {
            dbState.suscripciones = [
                { ref_usuario: 'emisor-user-id' },
                { ref_usuario: 'target-student-1' },
                { ref_usuario: 'target-student-2' },
            ];

            const params: DispatchParams = {
                tipo_evento: 'MATERIAL_PUBLICADO',
                payload: {
                    ref_evaluacion: 'eval-123',
                    ref_emisor: 'emisor-user-id',
                },
            };

            const result = await NotificationDispatcherService.dispatch(params);

            expect(result.success).toBe(true);
            expect(result.count).toBe(2);
            const inserted = mockInsert.mock.calls[0][0];
            const recipientIds = inserted.map((r: any) => r.ref_usuario);
            expect(recipientIds).not.toContain('emisor-user-id');
            expect(recipientIds).toEqual(['target-student-1', 'target-student-2']);
        });

        it('debe retornar éxito con count 0 si el único destinatario era el emisor', async () => {
            dbState.suscripciones = [{ ref_usuario: 'emisor-alone' }];

            const params: DispatchParams = {
                tipo_evento: 'MATERIAL_PUBLICADO',
                payload: {
                    ref_evaluacion: 'eval-123',
                    ref_emisor: 'emisor-alone',
                },
            };

            const result = await NotificationDispatcherService.dispatch(params);

            expect(result.success).toBe(true);
            expect(result.count).toBe(0);
            expect(result.pushSent).toBe(0);
            expect(mockInsert).not.toHaveBeenCalled();
        });
    });

    describe('3. Auto-Purga Resiliente de Suscripciones Web Push (410 / 404)', () => {
        it('debe eliminar de tabla_push_subscription los endpoints que devuelven statusCode 410 (Gone) o 404 (Not Found)', async () => {
            dbState.pushSubs = [
                {
                    endpoint: 'https://push.example.com/alive-sub',
                    p256dh: 'p256-alive',
                    auth: 'auth-alive',
                    ref_usuario: 'student-1',
                },
                {
                    endpoint: 'https://push.example.com/dead-410-sub',
                    p256dh: 'p256-dead-410',
                    auth: 'auth-dead-410',
                    ref_usuario: 'student-1',
                },
                {
                    endpoint: 'https://push.example.com/dead-404-sub',
                    p256dh: 'p256-dead-404',
                    auth: 'auth-dead-404',
                    ref_usuario: 'student-2',
                },
            ];

            (webpush.sendNotification as any).mockImplementation((target: any) => {
                if (target.endpoint.includes('dead-410-sub')) {
                    const error: any = new Error('Subscription expired');
                    error.statusCode = 410;
                    return Promise.reject(error);
                }
                if (target.endpoint.includes('dead-404-sub')) {
                    const error: any = new Error('Subscription not found');
                    error.status = 404;
                    return Promise.reject(error);
                }
                return Promise.resolve({ statusCode: 201 });
            });

            const params: DispatchParams = {
                tipo_evento: 'AVISO_DOCENTE',
                payload: {
                    ref_evaluacion: 'eval-123',
                    ref_emisor: 'docente-sender',
                },
            };

            const result = await NotificationDispatcherService.dispatch(params);

            expect(result.success).toBe(true);
            expect(result.pushSent).toBe(1); // Solo la viva tuvo éxito
            expect(webpush.sendNotification).toHaveBeenCalledTimes(3);

            // Debe haberse llamado a delete().in('endpoint', [410, 404])
            expect(mockDelete).toHaveBeenCalled();
            expect(mockDeleteIn).toHaveBeenCalledWith('endpoint', [
                'https://push.example.com/dead-410-sub',
                'https://push.example.com/dead-404-sub',
            ]);
        });

        it('no debe purgar endpoints si el fallo es un error transitorio de red (500, 503)', async () => {
            dbState.pushSubs = [
                {
                    endpoint: 'https://push.example.com/server-error-sub',
                    p256dh: 'p256-err',
                    auth: 'auth-err',
                    ref_usuario: 'student-1',
                },
            ];

            (webpush.sendNotification as any).mockImplementation(() => {
                const error: any = new Error('Internal Server Error at Push Service');
                error.statusCode = 503;
                return Promise.reject(error);
            });

            const params: DispatchParams = {
                tipo_evento: 'EVALUACION_INICIADA',
                payload: {
                    ref_evaluacion: 'eval-123',
                    ref_emisor: 'docente-sender',
                },
            };

            const result = await NotificationDispatcherService.dispatch(params);

            expect(result.success).toBe(true);
            expect(result.pushSent).toBe(0);
            expect(mockDeleteIn).not.toHaveBeenCalled();
        });
    });

    describe('4. Aislamiento y Manejo de Errores DB', () => {
        it('debe manejar errores de inserción en tabla_notificacion sin lanzar excepciones no controladas', async () => {
            mockInsert.mockResolvedValueOnce({
                error: { message: 'Fallo forzado en base de datos de prueba' },
            });

            const params: DispatchParams = {
                tipo_evento: 'MATERIAL_PUBLICADO',
                payload: {
                    ref_evaluacion: 'eval-123',
                    ref_emisor: 'docente-sender',
                },
            };

            const result = await NotificationDispatcherService.dispatch(params);

            expect(result.success).toBe(false);
            expect(result.error).toBe('Fallo forzado en base de datos de prueba');
            expect(result.pushSent).toBe(0);
        });
    });

    describe('5. processScheduledFiles', () => {
        it('debe retornar processed: 0 si no hay archivos programados vencidos', async () => {
            const origFrom = mockFrom.getMockImplementation()!;
            mockFrom.mockImplementation((table: string) => {
                if (table === 'tabla_archivo') {
                    return {
                        select: vi.fn().mockReturnValue({
                            eq: vi.fn().mockReturnValue({
                                eq: vi.fn().mockReturnValue({
                                    lte: vi.fn().mockResolvedValue({ data: [], error: null }),
                                }),
                            }),
                        }),
                    };
                }
                return (origFrom as any)(table);
            });

            const result = await NotificationDispatcherService.processScheduledFiles();

            expect(result).toEqual({
                success: true,
                processed: 0,
                notificationsSent: 0,
                pushSent: 0,
            });
            expect(mockInsert).not.toHaveBeenCalled();
        });

        it('debe actualizar archivos PROGRAMADO vencidos a VISIBLE y despachar MATERIAL_PUBLICADO o PAUTA_PUBLICADA', async () => {
            const dueFiles = [
                {
                    id: 'file-doc-1',
                    nombre: 'Guía Laboratorio 2.pdf',
                    tipo_documento: 'DOCUMENTO',
                    ref_evaluacion: 'eval-123',
                    ref_gestor: 'docente-sender',
                    fecha_disponibilidad: '2020-01-01T00:00:00.000Z',
                },
                {
                    id: 'file-inst-2',
                    nombre: 'Rúbrica Oficial.pdf',
                    tipo_documento: 'INSTRUMENTO',
                    ref_evaluacion: 'eval-123',
                    ref_gestor: 'docente-sender',
                    fecha_disponibilidad: '2020-01-01T00:00:00.000Z',
                },
            ];

            const mockUpdateSelect = vi.fn()
                .mockResolvedValueOnce({ data: [dueFiles[0]], error: null })
                .mockResolvedValueOnce({ data: [dueFiles[1]], error: null });
            const mockUpdateEqState = vi.fn().mockReturnValue({ select: mockUpdateSelect });
            const mockUpdateEqId = vi.fn().mockReturnValue({ eq: mockUpdateEqState });
            const mockArchivoUpdate = vi.fn().mockReturnValue({ eq: mockUpdateEqId });

            const origFrom = mockFrom.getMockImplementation()!;
            mockFrom.mockImplementation((table: string) => {
                if (table === 'tabla_archivo') {
                    return {
                        select: vi.fn().mockReturnValue({
                            eq: vi.fn().mockReturnValue({
                                eq: vi.fn().mockReturnValue({
                                    lte: vi.fn().mockResolvedValue({ data: dueFiles, error: null }),
                                }),
                            }),
                        }),
                        update: mockArchivoUpdate,
                    };
                }
                return (origFrom as any)(table);
            });

            const result = await NotificationDispatcherService.processScheduledFiles();

            expect(result.success).toBe(true);
            expect(result.processed).toBe(2);
            expect(result.notificationsSent).toBe(4); // 2 estudiantes * 2 archivos
            expect(mockArchivoUpdate).toHaveBeenCalledTimes(2);
            expect(mockArchivoUpdate).toHaveBeenCalledWith(
                expect.objectContaining({ estado_visibilidad: 'VISIBLE' })
            );

            expect(mockInsert).toHaveBeenCalledTimes(2);
            const firstDispatchRows = mockInsert.mock.calls[0][0];
            const secondDispatchRows = mockInsert.mock.calls[1][0];
            expect(firstDispatchRows[0].tipo_evento).toBe('MATERIAL_PUBLICADO');
            expect(firstDispatchRows[0].titulo).toContain('Guía Laboratorio 2.pdf');
            expect(secondDispatchRows[0].tipo_evento).toBe('PAUTA_PUBLICADA');
            expect(secondDispatchRows[0].titulo).toContain('Rúbrica Oficial.pdf');
        });

        it('debe promover en cascada la evaluación a VISIBLE y despachar EVALUACION_INICIADA si estaba OCULTO', async () => {
            const dueFile = {
                id: 'file-cascade-1',
                nombre: 'Enunciado Certamen.pdf',
                tipo_documento: 'DOCUMENTO',
                ref_evaluacion: 'eval-hidden-99',
                ref_gestor: 'docente-sender',
                fecha_disponibilidad: '2020-01-01T00:00:00.000Z',
                evaluacion: {
                    id: 'eval-hidden-99',
                    titulo: 'Certamen Recuperativo',
                    estado: 'OCULTO',
                    ref_curso: 'curso-123',
                    ref_gestor: 'docente-sender',
                },
            };

            const mockEvalUpdate = vi.fn().mockReturnValue({
                eq: vi.fn().mockResolvedValue({ error: null }),
            });

            const mockUpdateSelect = vi.fn().mockResolvedValue({ data: [dueFile], error: null });
            const mockUpdateEqState = vi.fn().mockReturnValue({ select: mockUpdateSelect });
            const mockUpdateEqId = vi.fn().mockReturnValue({ eq: mockUpdateEqState });
            const mockArchivoUpdate = vi.fn().mockReturnValue({ eq: mockUpdateEqId });

            const origFrom = mockFrom.getMockImplementation()!;
            mockFrom.mockImplementation((table: string) => {
                if (table === 'tabla_evaluacion') {
                    return {
                        update: mockEvalUpdate,
                        select: vi.fn().mockReturnValue({
                            eq: vi.fn().mockReturnValue({
                                maybeSingle: vi.fn().mockResolvedValue({
                                    data: {
                                        id: 'eval-hidden-99',
                                        titulo: 'Certamen Recuperativo',
                                        ref_curso: 'curso-123',
                                        slug_url: 'certamen-recuperativo',
                                    },
                                }),
                            }),
                        }),
                    };
                }
                if (table === 'tabla_archivo') {
                    return {
                        select: vi.fn().mockReturnValue({
                            eq: vi.fn().mockReturnValue({
                                eq: vi.fn().mockReturnValue({
                                    lte: vi.fn().mockResolvedValue({ data: [dueFile], error: null }),
                                }),
                            }),
                        }),
                        update: mockArchivoUpdate,
                    };
                }
                return (origFrom as any)(table);
            });

            const result = await NotificationDispatcherService.processScheduledFiles();

            expect(result.success).toBe(true);
            expect(result.processed).toBe(1);
            // La evaluación se promovió a VISIBLE
            expect(mockEvalUpdate).toHaveBeenCalledWith(
                expect.objectContaining({ estado: 'VISIBLE' })
            );
            // El archivo se promovió a VISIBLE
            expect(mockArchivoUpdate).toHaveBeenCalledWith(
                expect.objectContaining({ estado_visibilidad: 'VISIBLE' })
            );
            // Se despacharon 2 tipos de notificaciones: EVALUACION_INICIADA y MATERIAL_PUBLICADO
            expect(mockInsert).toHaveBeenCalledTimes(2);
            const firstDispatch = mockInsert.mock.calls[0][0];
            const secondDispatch = mockInsert.mock.calls[1][0];
            expect(firstDispatch[0].tipo_evento).toBe('EVALUACION_INICIADA');
            expect(firstDispatch[0].metadata?.origen).toBe('REVELACION_PROGRAMADA');
            expect(secondDispatch[0].tipo_evento).toBe('MATERIAL_PUBLICADO');
            expect(secondDispatch[0].metadata?.origen).toBe('REVELACION_PROGRAMADA');
        });
    });
});
