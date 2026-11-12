import React from 'react';
import type { TablaListaCotejoPayload, ItemCotejo } from '@core/types/template.types';
import { BlockControls } from './BlockControls';
import { PlusIcon, Trash2Icon } from '@components/icons/react/Icons';

interface TablaListaCotejoBloqueProps {
    contenido: TablaListaCotejoPayload;
    saltoPagina?: boolean;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
    onChange: (updated: TablaListaCotejoPayload) => void;
    onMoveUp?: () => void;
    onMoveDown?: () => void;
    onDuplicate?: () => void;
    onDelete?: () => void;
    onTogglePageBreak?: () => void;
}

export const TablaListaCotejoBloque: React.FC<TablaListaCotejoBloqueProps> = ({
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
    // Total de puntos
    const totalPuntos = contenido.items.reduce((acc, it) => acc + (Number(it.puntaje_maximo) || 0), 0);

    const handleAddItem = () => {
        const nextNum = contenido.items.length + 1;
        const newItem: ItemCotejo = {
            id: 'item_' + Math.random().toString(36).substring(2, 9),
            numero: nextNum,
            indicador: '',
            puntaje_maximo: 2,
            observaciones_default: '',
        };
        onChange({ ...contenido, items: [...contenido.items, newItem] });
    };

    const handleUpdateItem = (id: string, field: keyof ItemCotejo, value: any) => {
        const updated = contenido.items.map((it) =>
            it.id === id ? { ...it, [field]: value } : it
        );
        onChange({ ...contenido, items: updated });
    };

    const handleRemoveItem = (id: string) => {
        const filtered = contenido.items.filter((it) => it.id !== id);
        // Renumerar
        const renumbered = filtered.map((it, idx) => ({ ...it, numero: idx + 1 }));
        onChange({ ...contenido, items: renumbered });
    };

    return (
        <div className="bg-surface border border-border rounded-xl shadow-xs overflow-hidden">
            <BlockControls
                title="Pauta / Lista de Cotejo"
                badge="Verificación Binaria"
                canMoveUp={canMoveUp}
                canMoveDown={canMoveDown}
                pageBreakBefore={saltoPagina}
                onMoveUp={onMoveUp}
                onMoveDown={onMoveDown}
                onDuplicate={onDuplicate}
                onDelete={onDelete}
                onTogglePageBreak={onTogglePageBreak}
            />

            <div className="p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-tertiary/20 rounded-lg border border-border/50">
                    <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-heading">Puntaje Total Acumulado:</span>
                        <span className="text-xs font-extrabold bg-primary/10 text-primary px-2.5 py-0.5 rounded-full">
                            {totalPuntos} puntos
                        </span>
                    </div>

                    <div className="flex items-center gap-4">
                        <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-neutral select-none">
                            <input
                                type="checkbox"
                                checked={contenido.mostrar_puntajes}
                                onChange={(e) => onChange({ ...contenido, mostrar_puntajes: e.target.checked })}
                                className="rounded border-border text-primary focus:ring-primary h-3.5 w-3.5"
                            />
                            <span>Columna Puntaje</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-neutral select-none">
                            <input
                                type="checkbox"
                                checked={contenido.mostrar_observaciones}
                                onChange={(e) =>
                                    onChange({ ...contenido, mostrar_observaciones: e.target.checked })
                                }
                                className="rounded border-border text-primary focus:ring-primary h-3.5 w-3.5"
                            />
                            <span>Columna Observaciones</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-neutral select-none">
                            <input
                                type="checkbox"
                                checked={contenido.mostrar_firma_evaluador}
                                onChange={(e) =>
                                    onChange({ ...contenido, mostrar_firma_evaluador: e.target.checked })
                                }
                                className="rounded border-border text-primary focus:ring-primary h-3.5 w-3.5"
                            />
                            <span>Firma Evaluador</span>
                        </label>
                    </div>
                </div>

                {/* Lista de Indicadores */}
                <div className="space-y-2">
                    {contenido.items.map((it) => (
                        <div
                            key={it.id}
                            className="flex items-start gap-2 p-2.5 bg-tertiary/20 rounded-lg border border-border/60"
                        >
                            <span className="w-6 text-center font-bold text-xs text-heading mt-2 select-none">
                                {it.numero}.
                            </span>
                            <div className="flex-1 space-y-1.5">
                                <input
                                    type="text"
                                    value={it.indicador}
                                    onChange={(e) => handleUpdateItem(it.id, 'indicador', e.target.value)}
                                    placeholder="Indicador observable o criterio formal..."
                                    className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                                />
                                {contenido.mostrar_observaciones && (
                                    <input
                                        type="text"
                                        value={it.observaciones_default}
                                        onChange={(e) =>
                                            handleUpdateItem(it.id, 'observaciones_default', e.target.value)
                                        }
                                        placeholder="Comentario u observación por defecto (opcional)..."
                                        className="w-full bg-surface/70 border border-border/70 rounded-lg px-2.5 py-1 text-micro text-neutral"
                                    />
                                )}
                            </div>

                            {contenido.mostrar_puntajes && (
                                <div className="flex items-center gap-1 mt-1.5">
                                    <input
                                        type="number"
                                        min={1}
                                        max={100}
                                        value={it.puntaje_maximo}
                                        onChange={(e) =>
                                            handleUpdateItem(it.id, 'puntaje_maximo', parseInt(e.target.value) || 1)
                                        }
                                        className="w-12 text-center font-semibold bg-surface border border-border rounded py-1 text-xs text-heading"
                                    />
                                    <span className="text-micro text-neutral">pts</span>
                                </div>
                            )}

                            {contenido.items.length > 1 && (
                                <button
                                    type="button"
                                    onClick={() => handleRemoveItem(it.id)}
                                    className="p-1.5 text-placeholder hover:text-error mt-1.5"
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
                    <span>Agregar Indicador Observable</span>
                </button>
            </div>
        </div>
    );
};
