import { describe, it, expect, vi, beforeEach } from 'vitest';
import { supabase } from '../utils/supabase';
import { MetricsService, type DocenteMetricsDTO, type AdminMetricsDTO } from '../services/metrics/MetricsService';

vi.mock('../utils/supabase', () => {
    return {
        supabase: {
            auth: {
                getSession: vi.fn(),
            },
        },
    };
});

describe('MetricsService - Módulo de Analítica y Métricas', () => {
    const mockFetch = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubGlobal('fetch', mockFetch);
        (supabase.auth.getSession as any).mockResolvedValue({
            data: { session: { access_token: 'fake-jwt-token' } },
        });
    });

    describe('1. getDocenteMetrics (Métricas Docentes)', () => {
        const mockDocenteDTO: DocenteMetricsDTO = {
            kpis: {
                totalCursos: 2,
                totalEvaluaciones: 5,
                totalMateriales: 12,
                totalAccesos: 84,
                totalEstudiantesEnrolados: 60,
            },
            origenes: {
                ia: 5,
                plantilla: 3,
                subido: 2,
                manuales: 2,
                porcentajeIA: 42,
                porcentajePlantilla: 25,
                porcentajeSubido: 17,
                porcentajeManuales: 16,
            },
            visibilidad: {
                visibles: 8,
                ocultos: 3,
                programados: 1,
            },
            accesos: {
                total: 84,
                qrScan: 60,
                directLink: 24,
                estudiantesIdentificados: 70,
                estudiantesAnonimos: 14,
            },
            rankingEvaluaciones: [
                {
                    id: 'eval-1',
                    titulo: 'Certamen 1',
                    cursoNombre: 'INF-312 - Bases de Datos',
                    tipo: 'SUMATIVA',
                    totalAccesos: 48,
                    qrAccesos: 40,
                },
            ],
            cursosDisponibles: [
                { id: 'c1', nombre: 'Bases de Datos', codigo: 'INF-312' },
                { id: 'c2', nombre: 'Sistemas Operativos', codigo: 'INF-221' },
            ],
        };

        it('debe solicitar /api/docente/metricas sin parámetro cuando no se especifica curso', async () => {
            mockFetch.mockResolvedValueOnce({
                ok: true,
                json: async () => mockDocenteDTO,
            });

            const result = await MetricsService.getDocenteMetrics();

            expect(mockFetch).toHaveBeenCalledWith('/api/docente/metricas', {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: 'Bearer fake-jwt-token',
                },
            });
            expect(result).toEqual(mockDocenteDTO);
            expect(result.kpis.totalCursos).toBe(2);
            expect(result.origenes.porcentajeIA).toBe(42);
            expect(
                result.origenes.porcentajeIA +
                    result.origenes.porcentajePlantilla +
                    result.origenes.porcentajeSubido +
                    result.origenes.porcentajeManuales
            ).toBe(100);
        });

        it('debe adjuntar el parámetro ?cursoId cuando se filtra por una asignatura', async () => {
            mockFetch.mockResolvedValueOnce({
                ok: true,
                json: async () => mockDocenteDTO,
            });

            await MetricsService.getDocenteMetrics('curso-uuid-123');

            expect(mockFetch).toHaveBeenCalledWith('/api/docente/metricas?cursoId=curso-uuid-123', {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: 'Bearer fake-jwt-token',
                },
            });
        });

        it('debe omitir el parámetro cursoId si el valor es "todos"', async () => {
            mockFetch.mockResolvedValueOnce({
                ok: true,
                json: async () => mockDocenteDTO,
            });

            await MetricsService.getDocenteMetrics('todos');

            expect(mockFetch).toHaveBeenCalledWith('/api/docente/metricas', expect.any(Object));
        });

        it('debe propagar el mensaje de error si la petición falla', async () => {
            mockFetch.mockResolvedValueOnce({
                ok: false,
                json: async () => ({ error: 'No autorizado para ver este curso' }),
            });

            await expect(MetricsService.getDocenteMetrics('curso-ajeno')).rejects.toThrow(
                'No autorizado para ver este curso'
            );
        });
    });

    describe('2. getAdminMetrics (Métricas Institucionales de Administración)', () => {
        const mockAdminDTO: AdminMetricsDTO = {
            kpis: {
                totalUsuarios: 250,
                totalEstudiantes: 230,
                totalDocentesActivos: 18,
                totalDocentesPendientes: 5,
                totalAdministradores: 2,
                totalCursos: 28,
                totalEvaluaciones: 74,
                totalMateriales: 210,
                totalAccesosGlobales: 1420,
                totalFragmentosVectoriales: 850,
            },
            origenesGlobales: {
                ia: 95,
                plantilla: 65,
                subido: 40,
                manuales: 10,
                porcentajeIA: 45,
                porcentajePlantilla: 31,
                porcentajeSubido: 19,
                porcentajeManuales: 5,
            },
            accesosGlobales: {
                total: 1420,
                qrScan: 1100,
                directLink: 320,
                estudiantesIdentificados: 1250,
                estudiantesAnonimos: 170,
            },
            topDocentes: [
                {
                    id: 'doc-1',
                    nombreCompleto: 'Profesor Ejemplo',
                    correo: 'profesor@utalca.cl',
                    cursosCount: 3,
                    evaluacionesCount: 8,
                    materialesCount: 25,
                },
            ],
        };

        it('debe solicitar /api/admin/metricas con encabezado Bearer y retornar DTO global', async () => {
            mockFetch.mockResolvedValueOnce({
                ok: true,
                json: async () => mockAdminDTO,
            });

            const result = await MetricsService.getAdminMetrics();

            expect(mockFetch).toHaveBeenCalledWith('/api/admin/metricas', {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: 'Bearer fake-jwt-token',
                },
            });
            expect(result.kpis.totalUsuarios).toBe(250);
            expect(result.kpis.totalFragmentosVectoriales).toBe(850);
            expect(result.topDocentes).toHaveLength(1);
            expect(
                result.origenesGlobales.porcentajeIA +
                    result.origenesGlobales.porcentajePlantilla +
                    result.origenesGlobales.porcentajeSubido +
                    result.origenesGlobales.porcentajeManuales
            ).toBe(100);
        });

        it('debe rechazar con error si un usuario no administrador intenta acceder', async () => {
            mockFetch.mockResolvedValueOnce({
                ok: false,
                status: 403,
                json: async () => ({ error: 'Acceso denegado. Se requiere rol de Administrador.' }),
            });

            await expect(MetricsService.getAdminMetrics()).rejects.toThrow(
                'Acceso denegado. Se requiere rol de Administrador.'
            );
        });
    });
});
