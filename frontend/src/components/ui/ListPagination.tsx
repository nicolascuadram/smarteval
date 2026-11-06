import React from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '../icons/react/Icons';

export interface ListPaginationProps {
    currentPage: number;
    totalPages: number;
    startIndex: number;
    endIndex: number;
    totalItems: number;
    hasPrevPage: boolean;
    hasNextPage: boolean;
    onPrevPage: () => void;
    onNextPage: () => void;
    label?: string;
    className?: string;
}

/**
 * Componente de paginación desacoplado para cuadrículas de tarjetas y listados.
 * Mantiene estabilidad visual estricta (CLS ~ 0) y cero scroll.
 */
export const ListPagination: React.FC<ListPaginationProps> = ({
    currentPage,
    totalPages,
    startIndex,
    endIndex,
    totalItems,
    hasPrevPage,
    hasNextPage,
    onPrevPage,
    onNextPage,
    label = 'elementos',
    className = '',
}) => {
    // Si no hay ítems o solo hay 1 página, no renderizar barra innecesaria
    if (totalItems <= 0 || totalPages <= 1) {
        return null;
    }

    return (
        <nav
            aria-label={`Paginación de ${label}`}
            className={`mt-6 flex flex-col sm:flex-row items-center justify-between gap-3 bg-surface border border-border rounded-2xl px-5 py-3 shadow-xs ${className}`}
        >
            <p className="text-xs font-medium text-neutral tabular-nums">
                Mostrando <span className="font-bold text-heading">{startIndex}–{endIndex}</span> de{' '}
                <span className="font-bold text-heading">{totalItems}</span> {label}
            </p>
            <div className="inline-flex items-center gap-1">
                <button
                    type="button"
                    onClick={onPrevPage}
                    disabled={!hasPrevPage}
                    aria-label="Página anterior"
                    className="h-8 px-3 rounded-lg border border-border bg-surface text-xs font-semibold text-neutral hover:bg-tertiary hover:text-heading disabled:opacity-40 disabled:pointer-events-none transition-colors inline-flex items-center gap-1 cursor-pointer"
                >
                    <ChevronLeftIcon size={16} className="w-4 h-4" />
                    <span>Anterior</span>
                </button>
                <span className="text-xs font-semibold text-neutral tabular-nums px-2 min-w-[6.5rem] text-center">
                    Página {currentPage} de {totalPages}
                </span>
                <button
                    type="button"
                    onClick={onNextPage}
                    disabled={!hasNextPage}
                    aria-label="Página siguiente"
                    className="h-8 px-3 rounded-lg border border-border bg-surface text-xs font-semibold text-neutral hover:bg-tertiary hover:text-heading disabled:opacity-40 disabled:pointer-events-none transition-colors inline-flex items-center gap-1 cursor-pointer"
                >
                    <span>Siguiente</span>
                    <ChevronRightIcon size={16} className="w-4 h-4" />
                </button>
            </div>
        </nav>
    );
};
