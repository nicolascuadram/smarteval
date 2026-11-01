import { describe, it, expect } from 'vitest';
import {
    getCurrentPeriod,
    parsePeriod,
    comparePeriods,
    getAvailablePeriods,
} from '../core/utils/period';

describe('Period Utilities', () => {
    describe('getCurrentPeriod', () => {
        it('debe retornar semestre 1 para fechas entre enero y junio', () => {
            const march = new Date(2026, 2, 15); // Marzo 2026
            expect(getCurrentPeriod(march)).toBe('2026-1');

            const june = new Date(2026, 5, 30); // Junio 2026
            expect(getCurrentPeriod(june)).toBe('2026-1');
        });

        it('debe retornar semestre 2 para fechas entre julio y diciembre', () => {
            const july = new Date(2026, 6, 1); // Julio 2026
            expect(getCurrentPeriod(july)).toBe('2026-2');

            const nov = new Date(2026, 10, 15); // Noviembre 2026
            expect(getCurrentPeriod(nov)).toBe('2026-2');
        });
    });

    describe('parsePeriod', () => {
        it('debe parsear correctamente formato canónico YYYY-S', () => {
            expect(parsePeriod('2026-2')).toEqual({ year: 2026, semester: 2 });
            expect(parsePeriod('2025-1')).toEqual({ year: 2025, semester: 1 });
        });

        it('debe retornar null para formatos inválidos o nulos', () => {
            expect(parsePeriod('')).toBeNull();
            expect(parsePeriod('2026/1')).toBeNull();
            expect(parsePeriod('invalido')).toBeNull();
        });
    });

    describe('comparePeriods', () => {
        it('debe ordenar períodos cronológicamente', () => {
            expect(comparePeriods('2026-2', '2026-1')).toBeGreaterThan(0);
            expect(comparePeriods('2025-2', '2026-1')).toBeLessThan(0);
            expect(comparePeriods('2026-1', '2026-1')).toBe(0);
        });
    });

    describe('getAvailablePeriods', () => {
        it('debe generar períodos del año anterior, actual y siguiente en orden descendente', () => {
            const refDate = new Date(2026, 9, 31);
            const periods = getAvailablePeriods(refDate);

            expect(periods).toEqual([
                '2027-2',
                '2027-1',
                '2026-2',
                '2026-1',
                '2025-2',
                '2025-1',
            ]);
        });

        it('debe incluir un período histórico si no está en el rango generado', () => {
            const refDate = new Date(2026, 9, 31);
            const periods = getAvailablePeriods(refDate, '2024-1');

            expect(periods).toContain('2024-1');
            expect(periods[periods.length - 1]).toBe('2024-1');
        });
    });
});
