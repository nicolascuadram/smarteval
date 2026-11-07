import React from 'react';
import type {
    MatrizRubricaPayload,
    CriterioRubrica,
    NivelDesempeno,
} from '@core/types/template.types';
import { BlockControls } from './BlockControls';
import { PlusIcon, Trash2Icon } from '@components/icons/react/Icons';
import { obtenerNivelesPorDefecto } from '@services/documents/templatePresets';

interface MatrizRubricaBloqueProps {
    contenido: MatrizRubricaPayload;
    saltoPagina?: boolean;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
    onChange: (updated: MatrizRubricaPayload) => void;
    onMoveUp?: () => void;
    onMoveDown?: () => void;
    onDuplicate?: () => void;
    onDelete?: () => void;
    onTogglePageBreak?: () => void;
}

export const MatrizRubricaBloque: React.FC<MatrizRubricaBloqueProps> = ({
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
    // Suma de pesos
    const totalPeso = contenido.criterios.reduce((acc, c) => acc + (Number(c.peso_porcentaje) || 0), 0);
    const pesoOk = totalPeso === 100;

    // Agregar criterio
    const handleAddCriterio = () => {
        const newCrit: CriterioRubrica = {
            id: 'crit_' + Math.random().toString(36).substring(2, 9),
            nombre: 'Nuevo Criterio',
            peso_porcentaje: 10,
            descriptores_por_nivel: {},
        };
        contenido.niveles.forEach((n) => {
            newCrit.descriptores_por_nivel[n.id] = '';
        });
        onChange({ ...contenido, criterios: [...contenido.criterios, newCrit] });
    };

    // Actualizar criterio
    const handleUpdateCriterio = (id: string, field: keyof CriterioRubrica, value: any) => {
        const updated = contenido.criterios.map((c) =>
            c.id === id ? { ...c, [field]: value } : c
        );
        onChange({ ...contenido, criterios: updated });
    };

    // Actualizar descriptor celda
    const handleUpdateDescriptor = (criterioId: string, nivelId: string, text: string) => {
        const updated = contenido.criterios.map((c) => {
            if (c.id === criterioId) {
                return {
                    ...c,
                    descriptores_por_nivel: {
                        ...c.descriptores_por_nivel,
                        [nivelId]: text,
                    },
                };
            }
            return c;
        });
        onChange({ ...contenido, criterios: updated });
    };

    // Eliminar criterio
    const handleRemoveCriterio = (id: string) => {
        const updated = contenido.criterios.filter((c) => c.id !== id);
        onChange({ ...contenido, criterios: updated });
    };

    // Actualizar nivel (columna)
    const handleUpdateNivel = (id: string, field: keyof NivelDesempeno, value: any) => {
        const updated = contenido.niveles.map((n) =>
            n.id === id ? { ...n, [field]: value } : n
        );
        onChange({ ...contenido, niveles: updated });
    };

    const cantidadColumnasActual = contenido.niveles.length;

    // Cambiar cantidad de columnas (3 a 7) preservando los descriptores ya redactados
    const handleCambiarCantidadColumnas = (nuevaCantidad: number) => {
        const cant = Math.min(Math.max(nuevaCantidad, 3), 7);
        if (cant === contenido.niveles.length) return;

        const nuevosNivelesBase = obtenerNivelesPorDefecto(cant);

        // Remapear descriptores de criterios existentes manteniendo coherencia ordinal
        const criteriosActualizados = contenido.criterios.map((crit) => {
            const nuevosDescriptores: Record<string, string> = {};

            nuevosNivelesBase.forEach((nuevoNivel, idx) => {
                const nivelPrevio = contenido.niveles[idx];
                if (nivelPrevio && crit.descriptores_por_nivel[nivelPrevio.id] !== undefined) {
                    nuevosDescriptores[nuevoNivel.id] = crit.descriptores_por_nivel[nivelPrevio.id];
                } else {
                    nuevosDescriptores[nuevoNivel.id] = '';
                }
            });

            return {
                ...crit,
                descriptores_por_nivel: nuevosDescriptores,
            };
        });

        onChange({
            ...contenido,
            cantidad_columnas: cant,
            niveles: nuevosNivelesBase,
            criterios: criteriosActualizados,
        });
    };

    return (
        <div className="bg-surface border border-border rounded-xl shadow-xs overflow-hidden">
            <BlockControls
                title="Matriz de Rúbrica Analítica"
                badge="Instrumento Graduado"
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
                {/* Barra de estado y pesos */}
                <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-tertiary/20 rounded-lg border border-border/50">
                    <div className="flex flex-wrap items-center gap-4">
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-heading">Ponderación Total (PESO %):</span>
                            <span
                                className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full border ${pesoOk
                                        ? 'bg-success-bg text-success border-success-border'
                                        : 'bg-warning-bg text-warning border-warning-border'
                                    }`}
                            >
                                {totalPeso}% {pesoOk ? '✓ (Correcto)' : '(Debe sumar 100%)'}
                            </span>
                        </div>

                        {/* Selector de Cantidad de Columnas / Niveles */}
                        <div className="flex items-center gap-2">
                            <label htmlFor="selector-columnas-rubrica" className="text-xs font-bold text-heading">
                                Columnas:
                            </label>
                            <select
                                id="selector-columnas-rubrica"
                                value={cantidadColumnasActual}
                                onChange={(e) => handleCambiarCantidadColumnas(Number(e.target.value))}
                                className="text-xs font-semibold bg-surface text-heading border border-border rounded-lg px-2.5 py-1 focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer transition-colors"
                            >
                                <option value={3}>3 Niveles (Abreviada)</option>
                                <option value={4}>4 Niveles (Competencias)</option>
                                <option value={5}>5 Niveles (Canónica UTalca)</option>
                                <option value={6}>6 Niveles (Granular)</option>
                                <option value={7}>7 Niveles (Exhaustiva)</option>
                            </select>
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-neutral select-none">
                            <input
                                type="checkbox"
                                checked={contenido.mostrar_peso}
                                onChange={(e) => onChange({ ...contenido, mostrar_peso: e.target.checked })}
                                className="rounded border-border text-primary focus:ring-primary h-3.5 w-3.5"
                            />
                            <span>Columna Peso %</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-neutral select-none">
                            <input
                                type="checkbox"
                                checked={contenido.espacio_retroalimentacion}
                                onChange={(e) =>
                                    onChange({ ...contenido, espacio_retroalimentacion: e.target.checked })
                                }
                                className="rounded border-border text-primary focus:ring-primary h-3.5 w-3.5"
                            />
                            <span>Cuadro Retroalimentación</span>
                        </label>
                    </div>
                </div>

                {/* Tabla Matricial de Edición */}
                <div className="overflow-x-auto border border-border rounded-xl">
                    <table className="w-full text-left border-collapse min-w-[700px]">
                        <thead>
                            <tr className="bg-tertiary/60 border-b border-border text-xs font-bold text-heading">
                                <th className="p-2.5 w-44 border-r border-border">Criterio / Componente</th>
                                {contenido.niveles.map((n) => (
                                    <th key={n.id} className="p-2 border-r border-border text-center">
                                        <input
                                            type="text"
                                            value={n.titulo}
                                            onChange={(e) => handleUpdateNivel(n.id, 'titulo', e.target.value)}
                                            className="w-full text-center font-bold bg-surface/80 border border-border/70 rounded px-1 py-0.5 text-xs text-heading mb-1"
                                        />
                                        <input
                                            type="text"
                                            value={n.rango_nota}
                                            onChange={(e) => handleUpdateNivel(n.id, 'rango_nota', e.target.value)}
                                            className="w-full text-center font-normal bg-transparent text-micro text-neutral"
                                        />
                                    </th>
                                ))}
                                {contenido.mostrar_peso && (
                                    <th className="p-2.5 w-20 text-center">Peso %</th>
                                )}
                                <th className="p-2 w-10 text-center"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border text-xs">
                            {contenido.criterios.map((crit) => (
                                <tr key={crit.id} className="hover:bg-tertiary/10">
                                    <td className="p-2.5 border-r border-border align-top">
                                        <textarea
                                            rows={3}
                                            value={crit.nombre}
                                            onChange={(e) => handleUpdateCriterio(crit.id, 'nombre', e.target.value)}
                                            placeholder="Nombre del criterio..."
                                            className="w-full bg-surface border border-border rounded p-1.5 text-xs text-heading font-semibold focus:outline-none focus:ring-1 focus:ring-primary"
                                        />
                                    </td>

                                    {contenido.niveles.map((n) => (
                                        <td key={n.id} className="p-2 border-r border-border align-top">
                                            <textarea
                                                rows={3}
                                                value={crit.descriptores_por_nivel[n.id] || ''}
                                                onChange={(e) =>
                                                    handleUpdateDescriptor(crit.id, n.id, e.target.value)
                                                }
                                                placeholder="Descriptor del nivel..."
                                                className="w-full bg-surface border border-border rounded p-1.5 text-micro text-heading focus:outline-none focus:ring-1 focus:ring-primary leading-tight"
                                            />
                                        </td>
                                    ))}

                                    {contenido.mostrar_peso && (
                                        <td className="p-2.5 align-middle text-center">
                                            <div className="flex items-center justify-center gap-1">
                                                <input
                                                    type="number"
                                                    min={1}
                                                    max={100}
                                                    value={crit.peso_porcentaje}
                                                    onChange={(e) =>
                                                        handleUpdateCriterio(
                                                            crit.id,
                                                            'peso_porcentaje',
                                                            parseInt(e.target.value) || 0
                                                        )
                                                    }
                                                    className="w-14 text-center font-bold bg-surface border border-border rounded py-1 text-xs text-heading"
                                                />
                                                <span className="font-bold text-neutral">%</span>
                                            </div>
                                        </td>
                                    )}

                                    <td className="p-2 text-center align-middle">
                                        {contenido.criterios.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveCriterio(crit.id)}
                                                className="p-1 text-placeholder hover:text-error"
                                                title="Eliminar criterio"
                                            >
                                                <Trash2Icon size={14} />
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <button
                    type="button"
                    onClick={handleAddCriterio}
                    className="flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary/80 py-1 cursor-pointer"
                >
                    <PlusIcon size={14} />
                    <span>Agregar Criterio de Evaluación</span>
                </button>
            </div>
        </div>
    );
};
