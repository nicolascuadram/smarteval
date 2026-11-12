import React from 'react';
import type { InstruccionesPayload } from '@core/types/template.types';
import { BlockControls } from './BlockControls';
import { PlusIcon, Trash2Icon } from '@components/icons/react/Icons';

interface InstruccionesBloqueProps {
    contenido: InstruccionesPayload;
    saltoPagina?: boolean;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
    onChange: (updated: InstruccionesPayload) => void;
    onMoveUp?: () => void;
    onMoveDown?: () => void;
    onDuplicate?: () => void;
    onDelete?: () => void;
    onTogglePageBreak?: () => void;
}

export const InstruccionesBloque: React.FC<InstruccionesBloqueProps> = ({
    contenido,
    saltoPagina,
    canMoveUp,
    canMoveDown,
    onChange,
    onMoveUp,
    onMoveDown,
    onDuplicate,
    onDelete,
    onTogglePageBreak,
}) => {
    const handleItemChange = (index: number, text: string) => {
        const updated = [...contenido.items];
        updated[index] = text;
        onChange({ ...contenido, items: updated });
    };

    const handleAddItem = () => {
        onChange({ ...contenido, items: [...contenido.items, ''] });
    };

    const handleRemoveItem = (index: number) => {
        const updated = contenido.items.filter((_, i) => i !== index);
        onChange({ ...contenido, items: updated });
    };

    return (
        <div className="bg-surface border border-border rounded-xl shadow-xs overflow-hidden">
            <BlockControls
                title="Instrucciones Generales"
                badge="Directrices"
                canMoveUp={canMoveUp}
                canMoveDown={canMoveDown}
                pageBreakBefore={saltoPagina}
                onMoveUp={onMoveUp}
                onMoveDown={onMoveDown}
                onDuplicate={onDuplicate}
                onDelete={onDelete}
                onTogglePageBreak={onTogglePageBreak}
            />

            <div className="p-4 space-y-3">
                <div className="space-y-2">
                    {contenido.items.map((item, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                            <span className="text-neutral font-bold text-xs select-none">•</span>
                            <input
                                type="text"
                                value={item}
                                onChange={(e) => handleItemChange(idx, e.target.value)}
                                placeholder="Escriba una instrucción..."
                                className="flex-1 bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                            />
                            {contenido.items.length > 1 && (
                                <button
                                    type="button"
                                    onClick={() => handleRemoveItem(idx)}
                                    title="Eliminar instrucción"
                                    className="p-1.5 text-placeholder hover:text-error rounded-md"
                                >
                                    <Trash2Icon size={14} />
                                </button>
                            )}
                        </div>
                    ))}
                </div>

                <button
                    type="button"
                    onClick={handleAddItem}
                    className="flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary/80 py-1"
                >
                    <PlusIcon size={14} />
                    <span>Agregar Instrucción</span>
                </button>

                {/* Alerta de Copia / Integridad */}
                <div className="pt-3 border-t border-border/40">
                    <label className="flex items-center gap-2 cursor-pointer select-none mb-2">
                        <input
                            type="checkbox"
                            checked={contenido.mostrar_alerta_copia}
                            onChange={(e) =>
                                onChange({ ...contenido, mostrar_alerta_copia: e.target.checked })
                            }
                            className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                        />
                        <span className="text-xs font-medium text-heading">
                            Incluir Advertencia de Integridad Académica / Copia
                        </span>
                    </label>

                    {contenido.mostrar_alerta_copia && (
                        <input
                            type="text"
                            value={contenido.texto_alerta_copia}
                            onChange={(e) =>
                                onChange({ ...contenido, texto_alerta_copia: e.target.value })
                            }
                            placeholder="Cualquier copia total o parcial será sancionada..."
                            className="w-full bg-error-bg border border-error-border rounded-lg px-3 py-1.5 text-xs text-error font-medium focus:outline-none focus:ring-2 focus:ring-error"
                        />
                    )}
                </div>
            </div>
        </div>
    );
};
