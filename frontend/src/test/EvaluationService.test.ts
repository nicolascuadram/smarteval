import { describe, it, expect, vi, beforeEach } from 'vitest';
import { supabase } from '../utils/supabase';
import { EvaluationService } from '../services/EvaluationService';
import { FileService } from '../services/FileService';
import { NotificationService } from '../services/NotificationService';

vi.mock('../utils/supabase', () => {
    return {
        getAdminClient: vi.fn(),
        supabase: {
            from: vi.fn(),
            auth: {
                getUser: vi.fn(),
                getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
            },
        },
    };
});

// Mock NotificationService.dispatch
vi.mock('../services/NotificationService', () => ({
    NotificationService: {
        dispatch: vi.fn().mockResolvedValue({ success: true, count: 1, pushSent: 1 }),
        triggerScheduledCheck: vi.fn(),
    },
}));

describe('EvaluationService & Dependency Guards (Fase 4 Testing)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('1. Creación de Evaluaciones', () => {
        it('debe asignar estado OCULTO por defecto al crear una evaluación', async () => {
            const mockInsert = vi.fn().mockReturnValue({
                select: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({
                        data: {
                            id: 'eval-1',
                            titulo: 'Prueba Unidad 1',
                            tipo: 'PRUEBA',
                            estado: 'OCULTO',
                            ref_curso: 'curso-1',
                            ref_gestor: 'user-1',
                        },
                        error: null,
                    }),
                }),
            });

            (supabase.from as any).mockImplementation((table: string) => {
                if (table === 'tabla_evaluacion') {
                    return { insert: mockInsert };
                }
                return {};
            });

            const ev = await EvaluationService.createEvaluation({
                titulo: 'Prueba Unidad 1',
                tipo: 'PRUEBA',
                ref_curso: 'curso-1',
                ref_gestor: 'user-1',
            });

            expect(ev.estado).toBe('OCULTO');
            expect(mockInsert).toHaveBeenCalledWith(
                expect.objectContaining({
                    estado: 'OCULTO',
                    titulo: 'Prueba Unidad 1',
                })
            );
        });
    });

    describe('2. Transición de Visibilidad y Notificación', () => {
        it('debe despachar EVALUACION_INICIADA al cambiar de OCULTO a VISIBLE con metadata de origen', async () => {
            const mockSelectSingle = vi.fn().mockResolvedValue({
                data: { estado: 'OCULTO' },
                error: null,
            });

            const mockUpdate = vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                    select: vi.fn().mockReturnValue({
                        single: vi.fn().mockResolvedValue({
                            data: {
                                id: 'eval-1',
                                titulo: 'Certamen 1',
                                estado: 'VISIBLE',
                                ref_curso: 'curso-1',
                                ref_gestor: 'user-1',
                            },
                            error: null,
                        }),
                    }),
                }),
            });

            (supabase.from as any).mockImplementation((table: string) => {
                if (table === 'tabla_evaluacion') {
                    return {
                        select: vi.fn().mockReturnValue({
                            eq: vi.fn().mockReturnValue({
                                single: mockSelectSingle,
                            }),
                        }),
                        update: mockUpdate,
                    };
                }
                return {};
            });

            const updated = await EvaluationService.setEvaluationVisibility(
                'eval-1',
                'VISIBLE',
                'DOCENTE_MANUAL'
            );

            expect(updated.estado).toBe('VISIBLE');
            expect(NotificationService.dispatch).toHaveBeenCalledWith(
                expect.objectContaining({
                    tipo_evento: 'EVALUACION_INICIADA',
                    payload: expect.objectContaining({
                        ref_evaluacion: 'eval-1',
                        metadata: { origen: 'DOCENTE_MANUAL' },
                    }),
                })
            );
        });

        it('no debe despachar notificación si la evaluación ya era VISIBLE', async () => {
            const mockSelectSingle = vi.fn().mockResolvedValue({
                data: { estado: 'VISIBLE' },
                error: null,
            });

            const mockUpdate = vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                    select: vi.fn().mockReturnValue({
                        single: vi.fn().mockResolvedValue({
                            data: {
                                id: 'eval-1',
                                titulo: 'Certamen 1',
                                estado: 'VISIBLE',
                                ref_curso: 'curso-1',
                                ref_gestor: 'user-1',
                            },
                            error: null,
                        }),
                    }),
                }),
            });

            (supabase.from as any).mockImplementation((table: string) => {
                if (table === 'tabla_evaluacion') {
                    return {
                        select: vi.fn().mockReturnValue({
                            eq: vi.fn().mockReturnValue({
                                single: mockSelectSingle,
                            }),
                        }),
                        update: mockUpdate,
                    };
                }
                return {};
            });

            await EvaluationService.setEvaluationVisibility('eval-1', 'VISIBLE');

            expect(NotificationService.dispatch).not.toHaveBeenCalled();
        });
    });

    describe('3. Publicación Coordinada (publishEvaluationWithFile)', () => {
        it('debe promover la evaluación a VISIBLE y luego actualizar el archivo a VISIBLE', async () => {
            const setVisSpy = vi.spyOn(EvaluationService, 'setEvaluationVisibility').mockResolvedValue({
                id: 'eval-1',
                titulo: 'Certamen',
                estado: 'VISIBLE',
                tipo: 'PRUEBA',
                ref_curso: 'curso-1',
                ref_gestor: 'user-1',
                slug_url: 'certamen-slug',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
            });

            const updateFileSpy = vi.spyOn(FileService, 'updateFile').mockResolvedValue({
                id: 'file-1',
                nombre: 'Pauta.pdf',
                estado_visibilidad: 'VISIBLE',
                es_destacado: false,
                tipo_documento: 'INSTRUMENTO',
                ref_evaluacion: 'eval-1',
                ref_gestor: 'user-1',
                tipo_mime: 'application/pdf',
                storage_path: 'evaluaciones/eval-1/pauta.pdf',
                origen: 'SUBIDO',
                qr_inyectado: false,
                fecha_disponibilidad: null,
                es_contexto_ia: false,
                estado_indexacion: 'NOT_INDEXED',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
            });

            const result = await EvaluationService.publishEvaluationWithFile('eval-1', 'file-1', {
                fecha_disponibilidad: null,
            });

            expect(setVisSpy).toHaveBeenCalledWith('eval-1', 'VISIBLE', 'DOCENTE_MANUAL');
            expect(updateFileSpy).toHaveBeenCalledWith('file-1', {
                fecha_disponibilidad: null,
                estado_visibilidad: 'VISIBLE',
            });
            expect(result.evaluacion.estado).toBe('VISIBLE');
            expect(result.archivo.estado_visibilidad).toBe('VISIBLE');

            setVisSpy.mockRestore();
            updateFileSpy.mockRestore();
        });
    });

    describe('4. Guarda de Dependencia en FileService', () => {
        it('debe lanzar excepción al intentar actualizar un archivo a VISIBLE si la evaluación está en OCULTO', async () => {
            (supabase.from as any).mockImplementation((table: string) => {
                if (table === 'tabla_archivo') {
                    return {
                        select: vi.fn().mockReturnValue({
                            eq: vi.fn().mockReturnValue({
                                maybeSingle: vi.fn().mockResolvedValue({
                                    data: {
                                        id: 'file-1',
                                        nombre: 'Apoyo.pdf',
                                        ref_evaluacion: 'eval-hidden-1',
                                        estado_visibilidad: 'OCULTO',
                                    },
                                    error: null,
                                }),
                            }),
                        }),
                    };
                }
                if (table === 'tabla_evaluacion') {
                    return {
                        select: vi.fn().mockReturnValue({
                            eq: vi.fn().mockReturnValue({
                                maybeSingle: vi.fn().mockResolvedValue({
                                    data: { id: 'eval-hidden-1', estado: 'OCULTO' },
                                    error: null,
                                }),
                            }),
                        }),
                    };
                }
                return {};
            });

            await expect(
                FileService.updateFile('file-1', { estado_visibilidad: 'VISIBLE' })
            ).rejects.toThrow(
                'No es posible cambiar la visibilidad a VISIBLE porque la evaluación asociada se encuentra en estado OCULTO.'
            );
        });
    });
});
