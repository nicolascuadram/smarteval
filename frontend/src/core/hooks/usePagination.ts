import { useState, useMemo, useEffect, useCallback, useRef } from 'react';

export interface UsePaginationResult<T> {
    currentPage: number;
    totalPages: number;
    paginatedItems: T[];
    pageSize: number;
    totalItems: number;
    startIndex: number;
    endIndex: number;
    hasPrevPage: boolean;
    hasNextPage: boolean;
    nextPage: () => void;
    prevPage: () => void;
    goToPage: (page: number) => void;
    setPage: (page: number) => void;
}

export type UsePaginationReturn<T> = UsePaginationResult<T>;

/**
 * Hook universal de paginación desacoplada y estable.
 * Invariante: Cero scroll (sin window.scrollTo ni saltos de cursor).
 */
export function usePagination<T>(
    items: T[],
    pageSize: number,
    resetDeps: unknown[] = []
): UsePaginationResult<T> {
    const [currentPage, setCurrentPage] = useState<number>(1);
    const validPageSize = Math.max(1, pageSize);

    // Reseteo reactivo a página 1 cuando cambian las dependencias (filtros, búsquedas)
    const isFirstRender = useRef(true);
    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            return;
        }
        setCurrentPage(1);
    }, resetDeps); // eslint-disable-line react-hooks/exhaustive-deps

    const totalItems = items.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / validPageSize));

    // Ajuste automático si el total de elementos disminuye y currentPage queda fuera de rango
    const safePage = Math.min(Math.max(1, currentPage), totalPages);

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        } else if (currentPage < 1) {
            setCurrentPage(1);
        }
    }, [currentPage, totalPages]);

    const paginatedItems = useMemo(() => {
        if (totalItems === 0) return [];
        const start = (safePage - 1) * validPageSize;
        const end = start + validPageSize;
        return items.slice(start, end);
    }, [items, safePage, validPageSize, totalItems]);

    const startIndex = totalItems === 0 ? 0 : (safePage - 1) * validPageSize + 1;
    const endIndex = Math.min(safePage * validPageSize, totalItems);

    const hasPrevPage = safePage > 1;
    const hasNextPage = safePage < totalPages;

    const goToPage = useCallback(
        (page: number) => {
            const clamped = Math.max(1, Math.min(page, totalPages));
            setCurrentPage(clamped);
        },
        [totalPages]
    );

    const nextPage = useCallback(() => {
        setCurrentPage((prev) => Math.min(prev + 1, totalPages));
    }, [totalPages]);

    const prevPage = useCallback(() => {
        setCurrentPage((prev) => Math.max(prev - 1, 1));
    }, []);

    return {
        currentPage: safePage,
        totalPages,
        paginatedItems,
        pageSize: validPageSize,
        totalItems,
        startIndex,
        endIndex,
        hasPrevPage,
        hasNextPage,
        nextPage,
        prevPage,
        goToPage,
        setPage: goToPage,
    };
}
