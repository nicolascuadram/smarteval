import React from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '../icons/react/Icons';

export const Table: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className = '', children, ...props }) => {
    let footerNode: React.ReactNode = null;
    const tableChildren: React.ReactNode[] = [];

    React.Children.forEach(children, (child) => {
        if (React.isValidElement(child) && (child.type === TableFooter || (child.type as any)?.displayName === 'TableFooter' || (child.type as any)?.name === 'TableFooter')) {
            footerNode = child;
        } else {
            tableChildren.push(child);
        }
    });

    return (
        <div className="bg-surface rounded-2xl border border-border overflow-hidden shadow-sm" {...props}>
            <div className="overflow-x-auto">
                <table className={`w-full text-left border-collapse ${className}`}>
                    {tableChildren}
                </table>
            </div>
            {footerNode}
        </div>
    );
};

export const TableHeader: React.FC<React.HTMLAttributes<HTMLTableSectionElement>> = ({ className = '', children, ...props }) => (
    <thead className={`bg-background border-b border-border text-micro font-bold text-neutral uppercase tracking-wider ${className}`} {...props}>
        {children}
    </thead>
);

export const TableHead: React.FC<React.ThHTMLAttributes<HTMLTableCellElement>> = ({ className = '', children, ...props }) => (
    <th className={`px-6 py-3.5 ${className}`} {...props}>
        {children}
    </th>
);

export const TableBody: React.FC<React.HTMLAttributes<HTMLTableSectionElement>> = ({ className = '', children, ...props }) => (
    <tbody className={`divide-y divide-border/60 text-sm ${className}`} {...props}>
        {children}
    </tbody>
);

export const TableRow: React.FC<React.HTMLAttributes<HTMLTableRowElement>> = ({ className = '', children, ...props }) => (
    <tr className={`hover:bg-tertiary/30 transition-colors group ${className}`} {...props}>
        {children}
    </tr>
);

export const TableCell: React.FC<React.TdHTMLAttributes<HTMLTableCellElement>> = ({ className = '', children, ...props }) => (
    <td className={`px-6 py-4 ${className}`} {...props}>
        {children}
    </td>
);

export interface TableLoadingRowProps {
    colSpan: number;
    text?: string;
    message?: string;
}

export const TableLoadingRow: React.FC<TableLoadingRowProps> = ({
    colSpan,
    text,
    message,
}) => {
    const displayMessage = text || message || 'Cargando registros...';
    return (
        <tr>
            <td colSpan={colSpan} className="px-6 py-12 text-center text-neutral animate-pulse">
                <div className="flex flex-col items-center justify-center gap-2.5">
                    <div className="w-6 h-6 border-2 border-primary/20 border-t-primary rounded-full animate-spin" />
                    <span className="text-xs font-medium text-placeholder">{displayMessage}</span>
                </div>
            </td>
        </tr>
    );
};

export interface TableEmptyStateProps {
    colSpan: number;
    icon?: React.ReactNode;
    title: string;
    description?: React.ReactNode;
    action?: React.ReactNode;
}

export const TableEmptyState: React.FC<TableEmptyStateProps> = ({
    colSpan,
    icon,
    title,
    description,
    action,
}) => (
    <tr>
        <td colSpan={colSpan} className="px-6 py-12 text-center">
            <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto">
                {icon && <div className="p-3 bg-secondary/30 text-primary rounded-2xl mb-1 shrink-0">{icon}</div>}
                <h4 className="text-sm font-bold text-heading">{title}</h4>
                {description && <p className="text-xs text-placeholder leading-relaxed">{description}</p>}
                {action && <div className="mt-3">{action}</div>}
            </div>
        </td>
    </tr>
);

export interface TableFooterProps extends React.HTMLAttributes<HTMLDivElement> {
    total?: number;
    filtered?: number;
    label?: string;
    children?: React.ReactNode;
    // Props de paginación interactiva
    currentPage?: number;
    totalPages?: number;
    startIndex?: number;
    endIndex?: number;
    totalItems?: number;
    hasPrevPage?: boolean;
    hasNextPage?: boolean;
    onPrevPage?: () => void;
    onNextPage?: () => void;
}

export const TableFooter: React.FC<TableFooterProps> = ({
    total,
    filtered,
    label = 'elementos',
    children,
    className = '',
    currentPage,
    totalPages,
    startIndex,
    endIndex,
    totalItems,
    hasPrevPage,
    hasNextPage,
    onPrevPage,
    onNextPage,
    ...props
}) => {
    const isInteractive = currentPage !== undefined && totalPages !== undefined;
    const effectiveTotal = totalItems !== undefined ? totalItems : total;

    return (
        <div
            className={`px-6 py-3.5 bg-surface border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral ${className}`}
            {...props}
        >
            {isInteractive ? (
                <>
                    <p className="text-xs font-medium text-neutral tabular-nums">
                        {effectiveTotal === 0 ? (
                            <>Mostrando <span className="font-bold text-heading tabular-nums">0</span> de <span className="font-bold text-heading tabular-nums">0</span> {label}</>
                        ) : (
                            <>Mostrando <span className="font-bold text-heading tabular-nums">{startIndex}–{endIndex}</span> de <span className="font-bold text-heading tabular-nums">{effectiveTotal}</span> {label}</>
                        )}
                    </p>
                    <div className="flex items-center gap-2">
                        {children}
                        {totalPages > 1 && (
                            <div className="inline-flex items-center gap-1">
                                <button
                                    type="button"
                                    onClick={onPrevPage}
                                    disabled={!hasPrevPage}
                                    aria-label="Página anterior"
                                    className="h-8 px-2.5 rounded-lg border border-border bg-surface text-xs font-semibold text-neutral hover:bg-tertiary hover:text-heading disabled:opacity-40 disabled:pointer-events-none transition-colors inline-flex items-center gap-1 cursor-pointer"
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
                                    className="h-8 px-2.5 rounded-lg border border-border bg-surface text-xs font-semibold text-neutral hover:bg-tertiary hover:text-heading disabled:opacity-40 disabled:pointer-events-none transition-colors inline-flex items-center gap-1 cursor-pointer"
                                >
                                    <span>Siguiente</span>
                                    <ChevronRightIcon size={16} className="w-4 h-4" />
                                </button>
                            </div>
                        )}
                    </div>
                </>
            ) : children ? (
                children
            ) : (
                <span>
                    {filtered !== undefined && total !== undefined && filtered !== total
                        ? `Mostrando ${filtered} de ${total} ${label}`
                        : total !== undefined
                        ? `Total: ${total} ${label}`
                        : ''}
                </span>
            )}
        </div>
    );
};
TableFooter.displayName = 'TableFooter';

