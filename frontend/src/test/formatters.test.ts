import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
    formatRelativeTime,
    formatFecha,
    formatTipoDoc,
    formatOrigen,
    formatTipoEvaluacion,
    getFileEstado,
    formatDisponibilidad,
} from '../core/utils/formatters';

describe('Formatters Utility Module', () => {
    describe('formatRelativeTime', () => {
        beforeEach(() => {
            vi.useFakeTimers();
            vi.setSystemTime(new Date('2026-10-30T12:00:00Z'));
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it('debe retornar cadena vacía para fechas nulas o inválidas', () => {
            expect(formatRelativeTime('')).toBe('');
            expect(formatRelativeTime('fecha-invalida')).toBe('');
        });

        it('debe formatear diferencias menores a 60 segundos como "Hace un momento"', () => {
            const date = new Date('2026-10-30T11:59:30Z').toISOString();
            expect(formatRelativeTime(date)).toBe('Hace un momento');
        });

        it('debe formatear minutos correctamente', () => {
            const date = new Date('2026-10-30T11:45:00Z').toISOString();
            expect(formatRelativeTime(date)).toBe('Hace 15 min');
        });

        it('debe formatear horas correctamente', () => {
            const date = new Date('2026-10-30T09:00:00Z').toISOString();
            expect(formatRelativeTime(date)).toBe('Hace 3 h');
        });

        it('debe retornar "Ayer" para 1 día de diferencia', () => {
            const date = new Date('2026-10-29T11:00:00Z').toISOString();
            expect(formatRelativeTime(date)).toBe('Ayer');
        });

        it('debe retornar "Hace X días" para diferencias entre 2 y 6 días', () => {
            const date = new Date('2026-10-26T12:00:00Z').toISOString();
            expect(formatRelativeTime(date)).toBe('Hace 4 días');
        });

        it('debe formatear con toLocaleDateString para 7 o más días', () => {
            const date = new Date('2026-10-10T15:30:00Z').toISOString();
            const formatted = formatRelativeTime(date);
            expect(formatted.length).toBeGreaterThan(0);
            expect(formatted).not.toContain('Hace');
        });
    });

    describe('formatFecha', () => {
        it('debe retornar "-" para cadenas vacías o fechas inválidas', () => {
            expect(formatFecha('')).toBe('-');
            expect(formatFecha('no-es-fecha')).toBe('-');
        });

        it('debe formatear fechas válidas en formato chileno DD/MM/AAAA', () => {
            const result = formatFecha('2026-05-15T10:00:00Z');
            expect(result).toMatch(/\d{2}[-/]\d{2}[-/]\d{4}/);
        });
    });

    describe('formatTipoDoc', () => {
        it('debe retornar formato resumido por defecto', () => {
            expect(formatTipoDoc('DOCUMENTO')).toBe('Documento');
            expect(formatTipoDoc('INSTRUMENTO')).toBe('Instrumento');
            expect(formatTipoDoc('APOYO')).toBe('Apoyo');
        });

        it('debe retornar formato detallado cuando detailed=true', () => {
            expect(formatTipoDoc('DOCUMENTO', true)).toBe('Documento de Evaluación');
            expect(formatTipoDoc('INSTRUMENTO', true)).toBe('Instrumento / Rúbrica');
            expect(formatTipoDoc('APOYO', true)).toBe('Material de Apoyo');
        });

        it('debe devolver fallback para tipos desconocidos o vacíos', () => {
            expect(formatTipoDoc('OTRO_TIPO')).toBe('OTRO_TIPO');
            expect(formatTipoDoc('')).toBe('');
        });
    });

    describe('formatOrigen', () => {
        it('debe mapear los orígenes de documento reconocidos', () => {
            expect(formatOrigen('SUBIDO')).toBe('Subido');
            expect(formatOrigen('MANUAL')).toBe('Subido');
            expect(formatOrigen('PLANTILLA')).toBe('Plantilla');
            expect(formatOrigen('IA')).toBe('IA');
        });

        it('debe retornar el valor original o vacío para desconocidos', () => {
            expect(formatOrigen('DESCONOCIDO')).toBe('DESCONOCIDO');
            expect(formatOrigen('')).toBe('');
        });
    });

    describe('formatTipoEvaluacion', () => {
        it('debe mapear tipos de evaluación académica reconocidos', () => {
            expect(formatTipoEvaluacion('PRUEBA')).toBe('Prueba');
            expect(formatTipoEvaluacion('LABORATORIO')).toBe('Laboratorio');
            expect(formatTipoEvaluacion('TAREA')).toBe('Tarea');
            expect(formatTipoEvaluacion('PROYECTO')).toBe('Proyecto');
            expect(formatTipoEvaluacion('QUIZ')).toBe('Quiz');
            expect(formatTipoEvaluacion('RUBRICA')).toBe('Rúbrica');
            expect(formatTipoEvaluacion('PAUTA_COTEJO')).toBe('Pauta de Cotejo');
            expect(formatTipoEvaluacion('SOLUCIONARIO')).toBe('Solucionario');
            expect(formatTipoEvaluacion('OTRO')).toBe('Otro');
        });

        it('debe retornar el tipo como fallback si no está mapeado', () => {
            expect(formatTipoEvaluacion('EXAMEN_FINAL')).toBe('EXAMEN_FINAL');
            expect(formatTipoEvaluacion('')).toBe('');
        });
    });

    describe('getFileEstado y formatDisponibilidad', () => {
        beforeEach(() => {
            vi.useFakeTimers();
            vi.setSystemTime(new Date('2026-10-30T12:00:00Z'));
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it('getFileEstado: maneja archivos ocultos', () => {
            expect(
                getFileEstado({
                    estado_visibilidad: 'OCULTO',
                    fecha_disponibilidad: null,
                })
            ).toBe('Oculto');
        });

        it('getFileEstado: maneja archivos programados en el futuro', () => {
            expect(
                getFileEstado({
                    estado_visibilidad: 'PROGRAMADO',
                    fecha_disponibilidad: '2026-10-30T15:00:00Z',
                })
            ).toBe('Programado');
        });

        it('getFileEstado: promueve archivos programados vencidos a Visible', () => {
            expect(
                getFileEstado({
                    estado_visibilidad: 'PROGRAMADO',
                    fecha_disponibilidad: '2026-10-30T10:00:00Z',
                })
            ).toBe('Visible');
        });

        it('getFileEstado: maneja archivos visibles inmediatos', () => {
            expect(
                getFileEstado({
                    estado_visibilidad: 'VISIBLE',
                    fecha_disponibilidad: null,
                })
            ).toBe('Visible');
        });

        it('formatDisponibilidad: retorna Privado (Oculto) para archivos ocultos', () => {
            expect(
                formatDisponibilidad({
                    estado_visibilidad: 'OCULTO',
                    fecha_disponibilidad: null,
                })
            ).toBe('Privado (Oculto)');
        });

        it('formatDisponibilidad: retorna Inmediata para archivos visibles', () => {
            expect(
                formatDisponibilidad({
                    estado_visibilidad: 'VISIBLE',
                    fecha_disponibilidad: null,
                })
            ).toBe('Inmediata');
        });

        it('formatDisponibilidad: formatea fecha programada correctamente', () => {
            const formatted = formatDisponibilidad({
                estado_visibilidad: 'PROGRAMADO',
                fecha_disponibilidad: '2026-10-30T15:30:00Z',
            });
            expect(formatted).not.toBe('-');
            expect(formatted).not.toBe('Inmediata');
        });

        it('formatDisponibilidad: retorna "-" para fecha programada inválida', () => {
            expect(
                formatDisponibilidad({
                    estado_visibilidad: 'PROGRAMADO',
                    fecha_disponibilidad: 'invalida',
                })
            ).toBe('-');
        });
    });
});
