import React from 'react';
import {
    ChevronUpIcon,
    ChevronDownIcon,
    CopyIcon,
    Trash2Icon,
    FileTextIcon,
} from '@components/icons/react/Icons';

interface BlockControlsProps {
    title: string;
    badge?: string;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
    pageBreakBefore?: boolean;
    onMoveUp?: () => void;
    onMoveDown?: () => void;
    onDuplicate?: () => void;
    onDelete?: () => void;
    onTogglePageBreak?: () => void;
}

export const BlockControls: React.FC<BlockControlsProps> = ({
    title,
    badge,
    canMoveUp = true,
    canMoveDown = true,
    pageBreakBefore = false,
    onMoveUp,
    onMoveDown,
    onDuplicate,
    onDelete,
    onTogglePageBreak,
}) => {
    return (
        <div className="flex items-center justify-between border-b border-border/70 bg-tertiary/40 px-4 py-2.5 rounded-t-xl select-none">
            <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-heading">
                    {title}
                </span>
                {badge && (
                    <span className="text-badge font-semibold bg-primary/10 text-primary px-2 py-0.5 rounded-md">
                        {badge}
                    </span>
                )}
            </div>

            <div className="flex items-center gap-1">
                {onTogglePageBreak && (
                    <button
                        type="button"
                        onClick={onTogglePageBreak}
                        title={pageBreakBefore ? 'Salto de página antes: ACTIVO' : 'Activar salto de página antes'}
                        className={`p-1.5 rounded-lg text-xs font-medium flex items-center gap-1 transition-colors ${
                            pageBreakBefore
                                ? 'bg-primary text-white shadow-xs'
                                : 'text-neutral hover:bg-surface hover:text-heading'
                        }`}
                    >
                        <FileTextIcon size={14} />
                        <span className="hidden sm:inline text-micro">Salto Pág</span>
                    </button>
                )}

                {onMoveUp && (
                    <button
                        type="button"
                        onClick={onMoveUp}
                        disabled={!canMoveUp}
                        title="Mover arriba"
                        className="p-1.5 rounded-lg text-neutral hover:bg-surface hover:text-heading disabled:opacity-30 disabled:pointer-events-none transition-colors"
                    >
                        <ChevronUpIcon size={15} />
                    </button>
                )}

                {onMoveDown && (
                    <button
                        type="button"
                        onClick={onMoveDown}
                        disabled={!canMoveDown}
                        title="Mover abajo"
                        className="p-1.5 rounded-lg text-neutral hover:bg-surface hover:text-heading disabled:opacity-30 disabled:pointer-events-none transition-colors"
                    >
                        <ChevronDownIcon size={15} />
                    </button>
                )}

                {onDuplicate && (
                    <button
                        type="button"
                        onClick={onDuplicate}
                        title="Duplicar bloque"
                        className="p-1.5 rounded-lg text-neutral hover:bg-surface hover:text-primary transition-colors"
                    >
                        <CopyIcon size={14} />
                    </button>
                )}

                {onDelete && (
                    <button
                        type="button"
                        onClick={onDelete}
                        title="Eliminar bloque"
                        className="p-1.5 rounded-lg text-neutral hover:bg-error-bg hover:text-error transition-colors"
                    >
                        <Trash2Icon size={14} />
                    </button>
                )}
            </div>
        </div>
    );
};
