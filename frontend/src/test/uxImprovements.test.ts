import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { FileService } from '../services/academic/FileService';
import { supabase } from '../utils/supabase';

vi.mock('../utils/supabase', () => ({
    supabase: {
        from: vi.fn(),
        storage: {
            from: vi.fn(),
        },
    },
}));

vi.mock('../services/NotificationService', () => ({
    NotificationService: {
        notifyEvaluacionEvent: vi.fn().mockResolvedValue(undefined),
    },
}));

const frontendSrcDir = resolve(__dirname, '..');

function createUpdateChain(updatedRow: Record<string, any>) {
    const single = vi.fn().mockResolvedValue({ data: updatedRow, error: null });
    const select = vi.fn(() => ({ single }));
    const eq = vi.fn(() => ({ select }));
    const update = vi.fn(() => ({ eq }));
    return { update, eq, select, single };
}

function createSelectSingleChain(row: Record<string, any> | null) {
    const maybeSingle = vi.fn().mockResolvedValue({ data: row, error: null });
    const eq = vi.fn(() => ({ maybeSingle }));
    const select = vi.fn(() => ({ eq }));
    return { select, eq, maybeSingle };
}

describe('Mejoras UX y Visibilidad de Archivos (Fase 3)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('FileService.updateFileMetadata', () => {
        it('actualiza nombre/tipo/QR sin enviar estado_visibilidad ni fecha_disponibilidad en .update(...) y sin fallar aunque la evaluación esté en OCULTO', async () => {
            const updatedArchivo = {
                id: 'file-1',
                nombre: 'Pauta Certamen 1',
                tipo_documento: 'INSTRUMENTO',
                qr_inyectado: true,
                estado_visibilidad: 'OCULTO',
                fecha_disponibilidad: null,
                ref_evaluacion: 'eval-oculta',
            };
            const updateChain = createUpdateChain(updatedArchivo);

            (supabase.from as any).mockImplementation((table: string) => {
                if (table === 'tabla_archivo') {
                    return { update: updateChain.update };
                }
                throw new Error(`No debería consultar la tabla ${table}`);
            });

            const result = await FileService.updateFileMetadata('file-1', {
                nombre: '  Pauta Certamen 1  ',
                tipo_documento: 'INSTRUMENTO',
                qr_inyectado: true,
            });

            expect(result).toEqual(updatedArchivo);
            expect(supabase.from).toHaveBeenCalledTimes(1);
            expect(supabase.from).toHaveBeenCalledWith('tabla_archivo');
            expect(updateChain.update).toHaveBeenCalledTimes(1);

            const sentPayload = (updateChain.update as any).mock.calls[0][0];
            expect(sentPayload).toMatchObject({
                nombre: 'Pauta Certamen 1',
                tipo_documento: 'INSTRUMENTO',
                qr_inyectado: true,
            });
            expect(sentPayload).not.toHaveProperty('estado_visibilidad');
            expect(sentPayload).not.toHaveProperty('fecha_disponibilidad');
        });
    });

    describe('FileService.updateFileVisibility', () => {
        it('bloquea la transición a VISIBLE cuando la evaluación asociada está en OCULTO', async () => {
            const prevChain = createSelectSingleChain({
                estado_visibilidad: 'OCULTO',
                fecha_disponibilidad: null,
                tipo_documento: 'DOCUMENTO',
                nombre: 'Guía 1',
                ref_evaluacion: 'eval-oculta',
                ref_gestor: 'doc-1',
                es_contexto_ia: false,
            });
            const evalChain = createSelectSingleChain({ estado: 'OCULTO' });

            (supabase.from as any).mockImplementation((table: string) => {
                if (table === 'tabla_archivo') return { select: prevChain.select };
                if (table === 'tabla_evaluacion') return { select: evalChain.select };
                throw new Error(`Tabla inesperada: ${table}`);
            });

            await expect(
                FileService.updateFileVisibility('file-1', 'VISIBLE')
            ).rejects.toThrow(
                'No es posible cambiar la visibilidad a VISIBLE porque la evaluación asociada se encuentra en estado OCULTO.'
            );
        });

        it('valida fecha futura cuando el estado es PROGRAMADO', async () => {
            const prevChain = createSelectSingleChain({
                estado_visibilidad: 'OCULTO',
                fecha_disponibilidad: null,
                tipo_documento: 'DOCUMENTO',
                nombre: 'Guía 1',
                ref_evaluacion: 'eval-visible',
                ref_gestor: 'doc-1',
                es_contexto_ia: false,
            });

            (supabase.from as any).mockImplementation((table: string) => {
                if (table === 'tabla_archivo') return { select: prevChain.select };
                throw new Error(`Tabla inesperada: ${table}`);
            });

            await expect(
                FileService.updateFileVisibility('file-1', 'PROGRAMADO', null)
            ).rejects.toThrow('Debes indicar una fecha y hora de disponibilidad para programar la publicación.');

            const pastIso = new Date(Date.now() - 60_000).toISOString();
            await expect(
                FileService.updateFileVisibility('file-1', 'PROGRAMADO', pastIso)
            ).rejects.toThrow('La fecha y hora programada debe ser estrictamente futura.');

            const futureIso = new Date(Date.now() + 3600_000).toISOString();
            const updateChain = createUpdateChain({
                id: 'file-1',
                estado_visibilidad: 'PROGRAMADO',
                fecha_disponibilidad: futureIso,
                es_contexto_ia: false,
                ref_evaluacion: 'eval-visible',
                ref_gestor: 'doc-1',
                nombre: 'Guía 1',
                tipo_documento: 'DOCUMENTO',
            });

            (supabase.from as any).mockImplementation((table: string) => {
                if (table === 'tabla_archivo') {
                    return {
                        select: prevChain.select,
                        update: updateChain.update,
                    };
                }
                throw new Error(`Tabla inesperada: ${table}`);
            });

            const res = await FileService.updateFileVisibility('file-1', 'PROGRAMADO', futureIso);
            expect(res.estado_visibilidad).toBe('PROGRAMADO');
            expect((updateChain.update as any).mock.calls[0][0]).toMatchObject({
                estado_visibilidad: 'PROGRAMADO',
                fecha_disponibilidad: futureIso,
            });
        });

        it('limpia fecha_disponibilidad: null al pasar a OCULTO o VISIBLE', async () => {
            for (const targetEstado of ['OCULTO', 'VISIBLE'] as const) {
                const prevChain = createSelectSingleChain({
                    estado_visibilidad: 'PROGRAMADO',
                    fecha_disponibilidad: new Date(Date.now() + 3600_000).toISOString(),
                    tipo_documento: 'DOCUMENTO',
                    nombre: 'Guía 1',
                    ref_evaluacion: 'eval-visible',
                    ref_gestor: 'doc-1',
                    es_contexto_ia: true,
                });
                const evalChain = createSelectSingleChain({ estado: 'VISIBLE' });
                const updateChain = createUpdateChain({
                    id: 'file-1',
                    estado_visibilidad: targetEstado,
                    fecha_disponibilidad: null,
                    es_contexto_ia: true,
                    ref_evaluacion: 'eval-visible',
                    ref_gestor: 'doc-1',
                    nombre: 'Guía 1',
                    tipo_documento: 'DOCUMENTO',
                });

                (supabase.from as any).mockImplementation((table: string) => {
                    if (table === 'tabla_archivo') {
                        return {
                            select: prevChain.select,
                            update: updateChain.update,
                        };
                    }
                    if (table === 'tabla_evaluacion') {
                        return { select: evalChain.select };
                    }
                    throw new Error(`Tabla inesperada: ${table}`);
                });

                await FileService.updateFileVisibility('file-1', targetEstado);

                const sentPayload = (updateChain.update as any).mock.calls[0][0];
                expect(sentPayload).toMatchObject({
                    estado_visibilidad: targetEstado,
                    fecha_disponibilidad: null,
                });
            }
        });
    });

    describe('FileService.updateFile', () => {
        it('permite actualizar un archivo que ya era VISIBLE en una evaluación OCULTO sin error', async () => {
            const prevChain = createSelectSingleChain({
                estado_visibilidad: 'VISIBLE',
                fecha_disponibilidad: null,
                tipo_documento: 'DOCUMENTO',
                nombre: 'Guía Anterior',
                ref_evaluacion: 'eval-oculta',
                ref_gestor: 'doc-1',
                es_contexto_ia: false,
            });
            const updateChain = createUpdateChain({
                id: 'file-1',
                nombre: 'Guía Actualizada',
                estado_visibilidad: 'VISIBLE',
                fecha_disponibilidad: null,
                es_contexto_ia: false,
                ref_evaluacion: 'eval-oculta',
                ref_gestor: 'doc-1',
                tipo_documento: 'DOCUMENTO',
            });

            (supabase.from as any).mockImplementation((table: string) => {
                if (table === 'tabla_archivo') {
                    return {
                        select: prevChain.select,
                        update: updateChain.update,
                    };
                }
                throw new Error(`No debería bloquear ni consultar ${table}`);
            });

            const res = await FileService.updateFile('file-1', {
                nombre: 'Guía Actualizada',
                estado_visibilidad: 'VISIBLE',
            });

            expect(res.nombre).toBe('Guía Actualizada');
            expect(res.estado_visibilidad).toBe('VISIBLE');
        });

        it('bloquea la actualización a VISIBLE únicamente si prevFile.estado_visibilidad !== VISIBLE en evaluación OCULTO', async () => {
            const prevChain = createSelectSingleChain({
                estado_visibilidad: 'OCULTO',
                fecha_disponibilidad: null,
                tipo_documento: 'DOCUMENTO',
                nombre: 'Guía Oculta',
                ref_evaluacion: 'eval-oculta',
                ref_gestor: 'doc-1',
                es_contexto_ia: false,
            });
            const evalChain = createSelectSingleChain({ estado: 'OCULTO' });

            (supabase.from as any).mockImplementation((table: string) => {
                if (table === 'tabla_archivo') return { select: prevChain.select };
                if (table === 'tabla_evaluacion') return { select: evalChain.select };
                throw new Error(`Tabla inesperada: ${table}`);
            });

            await expect(
                FileService.updateFile('file-1', {
                    nombre: 'Guía Oculta Editada',
                    estado_visibilidad: 'VISIBLE',
                })
            ).rejects.toThrow(
                'No es posible cambiar la visibilidad a VISIBLE porque la evaluación asociada se encuentra en estado OCULTO.'
            );
        });
    });

    describe('Verificación estructural estática de 404.astro y privacidad.astro', () => {
        it('404.astro existe, asigna status 404 y contiene enlaces a / y /escaner', () => {
            const page404Path = resolve(frontendSrcDir, 'pages/404.astro');
            expect(existsSync(page404Path)).toBe(true);

            const content = readFileSync(page404Path, 'utf-8');
            expect(content).toContain('Astro.response.status = 404');
            expect(content).toContain('href="/"');
            expect(content).toContain('href="/escaner"');
        });

        it('privacidad.astro existe con sus secciones clave y está enlazado desde index.astro, auth.astro y StudentProfileView.tsx', () => {
            const privacidadPath = resolve(frontendSrcDir, 'pages/privacidad.astro');
            expect(existsSync(privacidadPath)).toBe(true);

            const privacidadContent = readFileSync(privacidadPath, 'utf-8');
            expect(privacidadContent).toContain('Política de Privacidad y Uso de Datos');
            expect(privacidadContent).toContain('1. Identidad y acceso institucional');
            expect(privacidadContent).toContain('2. Trazabilidad de acceso mediante códigos QR');
            expect(privacidadContent).toContain('3. Notificaciones Web Push (VAPID) revocables');
            expect(privacidadContent).toContain('4. Procesamiento documental con Inteligencia Artificial (OpenRouter)');
            expect(privacidadContent).toContain('5. Seguridad técnica de la infraestructura');

            const indexContent = readFileSync(resolve(frontendSrcDir, 'pages/index.astro'), 'utf-8');
            const authContent = readFileSync(resolve(frontendSrcDir, 'pages/auth.astro'), 'utf-8');
            const profileContent = readFileSync(
                resolve(frontendSrcDir, 'components/estudiantes/StudentProfileView.tsx'),
                'utf-8'
            );

            expect(indexContent).toContain('href="/privacidad"');
            expect(authContent).toContain('href="/privacidad"');
            expect(profileContent).toContain('href="/privacidad"');
        });
    });
});
