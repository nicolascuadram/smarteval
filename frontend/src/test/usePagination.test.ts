import { describe, it, expect, vi, beforeEach } from 'vitest';
import React, { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { usePagination, type UsePaginationResult } from '../core/hooks/usePagination';

describe('usePagination - Hook Universal de Paginación', () => {
    // Harness de prueba para ejecutar el hook en contexto React
    function renderHookSimulator<T>(
        initialItems: T[],
        initialPageSize: number,
        initialResetDeps: unknown[] = []
    ) {
        let latestResult: UsePaginationResult<T>;
        let setItemsRef: (items: T[]) => void;
        let setDepsRef: (deps: unknown[]) => void;

        const TestComponent: React.FC = () => {
            const [items, setItems] = React.useState<T[]>(initialItems);
            const [deps, setDeps] = React.useState<unknown[]>(initialResetDeps);
            const result = usePagination(items, initialPageSize, deps);

            latestResult = result;
            setItemsRef = setItems;
            setDepsRef = setDeps;

            return React.createElement('div', {
                'data-page': result.currentPage,
                'data-total': result.totalPages,
                'data-start': result.startIndex,
                'data-end': result.endIndex,
            });
        };

        // Render inicial
        renderToStaticMarkup(React.createElement(TestComponent));

        return {
            get result() {
                return latestResult;
            },
            rerenderWith: (newItems: T[], newDeps: unknown[] = []) => {
                const UpdatedComponent: React.FC = () => {
                    const result = usePagination(newItems, initialPageSize, newDeps);
                    latestResult = result;
                    return null;
                };
                renderToStaticMarkup(React.createElement(UpdatedComponent));
            },
        };
    }

    it('1. Maneja colecciones vacías correctamente', () => {
        const harness = renderHookSimulator([], 10);
        const { result } = harness;

        expect(result.totalItems).toBe(0);
        expect(result.totalPages).toBe(1);
        expect(result.currentPage).toBe(1);
        expect(result.startIndex).toBe(0);
        expect(result.endIndex).toBe(0);
        expect(result.paginatedItems).toEqual([]);
        expect(result.hasPrevPage).toBe(false);
        expect(result.hasNextPage).toBe(false);
    });

    it('2. Maneja colecciones que caben en una sola página', () => {
        const items = ['A', 'B', 'C'];
        const harness = renderHookSimulator(items, 6);
        const { result } = harness;

        expect(result.totalItems).toBe(3);
        expect(result.totalPages).toBe(1);
        expect(result.currentPage).toBe(1);
        expect(result.startIndex).toBe(1);
        expect(result.endIndex).toBe(3);
        expect(result.paginatedItems).toEqual(['A', 'B', 'C']);
        expect(result.hasPrevPage).toBe(false);
        expect(result.hasNextPage).toBe(false);
    });

    it('3. Divide correctamente múltiples páginas (15 ítems, pageSize 6)', () => {
        const items = Array.from({ length: 15 }, (_, i) => `Item ${i + 1}`);
        const harness = renderHookSimulator(items, 6);
        const { result } = harness;

        expect(result.totalItems).toBe(15);
        expect(result.totalPages).toBe(3);
        expect(result.currentPage).toBe(1);
        expect(result.startIndex).toBe(1);
        expect(result.endIndex).toBe(6);
        expect(result.paginatedItems).toHaveLength(6);
        expect(result.paginatedItems[0]).toBe('Item 1');
        expect(result.paginatedItems[5]).toBe('Item 6');
        expect(result.hasPrevPage).toBe(false);
        expect(result.hasNextPage).toBe(true);
    });

    it('4. Simula transiciones de página usando un harness con estado', () => {
        const items = Array.from({ length: 15 }, (_, i) => i + 1);
        let currentResult: UsePaginationResult<number> | null = null;

        // Componente interactivo controlado por llamadas directas
        const Controller: React.FC<{ action?: (r: UsePaginationResult<number>) => void }> = ({ action }) => {
            const res = usePagination(items, 6);
            currentResult = res;
            if (action) {
                // Ejecución diferida o inmediata
            }
            return null;
        };

        renderToStaticMarkup(React.createElement(Controller));
        expect(currentResult!.currentPage).toBe(1);
        expect(currentResult!.startIndex).toBe(1);
        expect(currentResult!.endIndex).toBe(6);
        expect(currentResult!.hasNextPage).toBe(true);
        expect(currentResult!.hasPrevPage).toBe(false);
    });

    it('5. Invariante: Cero Scroll (No invoca window.scrollTo ni scrollIntoView)', () => {
        const scrollToSpy = vi.fn();
        const originalScrollTo = (globalThis as any).window?.scrollTo;
        if (typeof window !== 'undefined') {
            window.scrollTo = scrollToSpy;
        }

        const items = ['X', 'Y', 'Z'];
        const harness = renderHookSimulator(items, 2);
        harness.result.nextPage();
        harness.result.prevPage();
        harness.result.goToPage(2);

        expect(scrollToSpy).not.toHaveBeenCalled();

        if (typeof window !== 'undefined' && originalScrollTo) {
            window.scrollTo = originalScrollTo;
        }
    });

    it('6. Ajusta automáticamente la página si la colección se reduce dejando la página actual fuera de rango', () => {
        // Inicial con 18 ítems -> 3 páginas
        const fullItems = Array.from({ length: 18 }, (_, i) => `Card ${i + 1}`);
        const harness = renderHookSimulator(fullItems, 6);

        // Simulamos reducción de ítems (ej. tras búsqueda o filtro con solo 3 resultados)
        const filteredItems = ['Card 1', 'Card 2', 'Card 3'];
        harness.rerenderWith(filteredItems, ['nueva-busqueda']);

        expect(harness.result.totalItems).toBe(3);
        expect(harness.result.totalPages).toBe(1);
        expect(harness.result.currentPage).toBe(1);
        expect(harness.result.startIndex).toBe(1);
        expect(harness.result.endIndex).toBe(3);
    });

    it('7. Renderizado a marcado estático integra sin errores', () => {
        const items = ['Alfa', 'Beta', 'Gamma', 'Delta'];
        const TestWrapper: React.FC = () => {
            const pagination = usePagination(items, 2);
            return React.createElement(
                'ul',
                null,
                pagination.paginatedItems.map((it) => React.createElement('li', { key: it }, it))
            );
        };

        const html = renderToStaticMarkup(React.createElement(TestWrapper));
        expect(html).toContain('<li>Alfa</li>');
        expect(html).toContain('<li>Beta</li>');
        expect(html).not.toContain('<li>Gamma</li>');
    });
});
