import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ListPagination } from '../components/ui/ListPagination';

describe('ListPagination - Componente de Paginación para Cuadrículas y Listados', () => {
    it('1. Retorna null cuando totalItems es 0', () => {
        const html = renderToStaticMarkup(
            <ListPagination
                currentPage={1}
                totalPages={1}
                startIndex={0}
                endIndex={0}
                totalItems={0}
                hasPrevPage={false}
                hasNextPage={false}
                onPrevPage={vi.fn()}
                onNextPage={vi.fn()}
                label="cursos"
            />
        );
        expect(html).toBe('');
    });

    it('2. Retorna null cuando totalPages es 1', () => {
        const html = renderToStaticMarkup(
            <ListPagination
                currentPage={1}
                totalPages={1}
                startIndex={1}
                endIndex={4}
                totalItems={4}
                hasPrevPage={false}
                hasNextPage={false}
                onPrevPage={vi.fn()}
                onNextPage={vi.fn()}
                label="cursos"
            />
        );
        expect(html).toBe('');
    });

    it('3. Renderiza nav accesible cuando hay más de una página', () => {
        const html = renderToStaticMarkup(
            <ListPagination
                currentPage={1}
                totalPages={3}
                startIndex={1}
                endIndex={6}
                totalItems={15}
                hasPrevPage={false}
                hasNextPage={true}
                onPrevPage={vi.fn()}
                onNextPage={vi.fn()}
                label="asignaturas"
            />
        );

        expect(html).toContain('aria-label="Paginación de asignaturas"');
        expect(html).toContain('Mostrando');
        expect(html).toContain('1–6');
        expect(html).toContain('15');
        expect(html).toContain('asignaturas');
        expect(html).toContain('Página 1 de 3');
        expect(html).toContain('aria-label="Página anterior"');
        expect(html).toContain('aria-label="Página siguiente"');
    });

    it('4. Deshabilita botón anterior en la primera página', () => {
        const html = renderToStaticMarkup(
            <ListPagination
                currentPage={1}
                totalPages={3}
                startIndex={1}
                endIndex={6}
                totalItems={15}
                hasPrevPage={false}
                hasNextPage={true}
                onPrevPage={vi.fn()}
                onNextPage={vi.fn()}
                label="asignaturas"
            />
        );

        // El botón anterior debe estar deshabilitado
        expect(html).toContain('disabled="" aria-label="Página anterior"');
        // El botón siguiente no debe tener disabled
        expect(html).not.toContain('disabled="" aria-label="Página siguiente"');
    });

    it('5. Deshabilita botón siguiente en la última página', () => {
        const html = renderToStaticMarkup(
            <ListPagination
                currentPage={3}
                totalPages={3}
                startIndex={13}
                endIndex={15}
                totalItems={15}
                hasPrevPage={true}
                hasNextPage={false}
                onPrevPage={vi.fn()}
                onNextPage={vi.fn()}
                label="asignaturas"
            />
        );

        // El botón anterior está habilitado
        expect(html).not.toContain('disabled="" aria-label="Página anterior"');
        // El botón siguiente está deshabilitado
        expect(html).toContain('disabled="" aria-label="Página siguiente"');
        expect(html).toContain('Página 3 de 3');
    });
});
