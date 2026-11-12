import React from 'react';
import type {
    ItemPreguntaPayload,
    SubIncisoPregunta,
    AlternativaPregunta,
} from '@core/types/template.types';
import { BlockControls } from './BlockControls';
import { PlusIcon, Trash2Icon } from '@components/icons/react/Icons';

interface ItemPreguntaBloqueProps {
    contenido: ItemPreguntaPayload;
    saltoPagina?: boolean;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
    onChange: (updated: ItemPreguntaPayload) => void;
    onMoveUp?: () => void;
    onMoveDown?: () => void;
    onDuplicate?: () => void;
    onDelete?: () => void;
    onTogglePageBreak?: () => void;
}

export const ItemPreguntaBloque: React.FC<ItemPreguntaBloqueProps> = ({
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
    const handleChange = (field: keyof ItemPreguntaPayload, value: any) => {
        onChange({ ...contenido, [field]: value });
    };

    // Manejo de alternativas
    const handleAddAlternativa = () => {
        const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
        const nextLetter = letters[contenido.opciones_alternativas.length] || `Alt ${contenido.opciones_alternativas.length + 1}`;
        const newAlt: AlternativaPregunta = {
            id: 'alt_' + Math.random().toString(36).substring(2, 9),
            letra: nextLetter,
            texto: '',
        };
        onChange({
            ...contenido,
            opciones_alternativas: [...contenido.opciones_alternativas, newAlt],
        });
    };

    const handleUpdateAlternativa = (id: string, texto: string) => {
        const updated = contenido.opciones_alternativas.map((a) =>
            a.id === id ? { ...a, texto } : a
        );
        onChange({ ...contenido, opciones_alternativas: updated });
    };

    const handleRemoveAlternativa = (id: string) => {
        const updated = contenido.opciones_alternativas.filter((a) => a.id !== id);
        onChange({ ...contenido, opciones_alternativas: updated });
    };

    // Manejo de sub-incisos
    const handleAddSubInciso = () => {
        const letters = ['a', 'b', 'c', 'd', 'e', 'f'];
        const nextLetter = letters[contenido.sub_incisos.length] || `i${contenido.sub_incisos.length + 1}`;
        const newSub: SubIncisoPregunta = {
            id: 'sub_' + Math.random().toString(36).substring(2, 9),
            letra: nextLetter,
            enunciado: '',
            puntaje: '0.5 puntos',
            tipo_respuesta: 'LINEAS_PUNTEADAS',
            cantidad_lineas: 3,
        };
        onChange({
            ...contenido,
            sub_incisos: [...contenido.sub_incisos, newSub],
        });
    };

    const handleUpdateSubInciso = (id: string, field: keyof SubIncisoPregunta, value: any) => {
        const updated = contenido.sub_incisos.map((s) =>
            s.id === id ? { ...s, [field]: value } : s
        );
        onChange({ ...contenido, sub_incisos: updated });
    };

    const handleRemoveSubInciso = (id: string) => {
        const updated = contenido.sub_incisos.filter((s) => s.id !== id);
        onChange({ ...contenido, sub_incisos: updated });
    };

    return (
        <div className="bg-surface border border-border rounded-xl shadow-xs overflow-hidden">
            <BlockControls
                title={`Pregunta ${contenido.numero || ''}`}
                badge={
                    contenido.modalidad === 'SUB_INCISOS'
                        ? 'Sub-Incisos Fraccionarios'
                        : contenido.modalidad === 'SELECCION_MULTIPLE'
                        ? 'Selección Múltiple'
                        : 'Desarrollo'
                }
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
                {/* Selector de Modalidad y Puntaje */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                        <label className="block text-xs font-medium text-neutral mb-1">
                            N° Pregunta
                        </label>
                        <input
                            type="text"
                            value={contenido.numero}
                            onChange={(e) => handleChange('numero', e.target.value)}
                            placeholder="1"
                            className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading font-bold focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-neutral mb-1">
                            Puntaje Asignado
                        </label>
                        <input
                            type="text"
                            value={contenido.puntaje}
                            onChange={(e) => handleChange('puntaje', e.target.value)}
                            placeholder="1.5 puntos"
                            className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-neutral mb-1">
                            Tipo de Pregunta
                        </label>
                        <select
                            value={contenido.modalidad}
                            onChange={(e) => handleChange('modalidad', e.target.value)}
                            className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading font-medium focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                        >
                            <option value="SUB_INCISOS">Sub-Incisos (Incisos a, b con puntajes)</option>
                            <option value="DESARROLLO">Desarrollo Abierto Simple</option>
                            <option value="SELECCION_MULTIPLE">Selección Múltiple (Alternativas)</option>
                        </select>
                    </div>
                </div>

                {/* Enunciado Principal */}
                <div>
                    <label className="block text-xs font-bold text-heading mb-1">
                        Enunciado de la Pregunta
                    </label>
                    <textarea
                        rows={3}
                        value={contenido.enunciado}
                        onChange={(e) => handleChange('enunciado', e.target.value)}
                        placeholder="Escriba el enunciado del problema o caso de estudio..."
                        className="w-full bg-surface border border-border rounded-lg p-2.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary shadow-2xs"
                    />
                </div>

                {/* MODALIDAD: DESARROLLO */}
                {contenido.modalidad === 'DESARROLLO' && (
                    <div className="p-3 bg-tertiary/20 rounded-lg border border-border/50 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-medium text-neutral mb-1">
                                Formato de Respuesta
                            </label>
                            <select
                                value={contenido.tipo_respuesta}
                                onChange={(e) => handleChange('tipo_respuesta', e.target.value)}
                                className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                            >
                                <option value="LINEAS_PUNTEADAS">Líneas Punteadas</option>
                                <option value="CUADRO_TEXTO">Recuadro en Blanco</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-neutral mb-1">
                                Cantidad de Líneas / Altura ({contenido.cantidad_lineas || 3})
                            </label>
                            <input
                                type="range"
                                min={1}
                                max={12}
                                value={contenido.cantidad_lineas || 3}
                                onChange={(e) => handleChange('cantidad_lineas', parseInt(e.target.value))}
                                className="w-full mt-2 accent-primary cursor-pointer"
                            />
                        </div>
                    </div>
                )}

                {/* MODALIDAD: SELECCIÓN MÚLTIPLE */}
                {contenido.modalidad === 'SELECCION_MULTIPLE' && (
                    <div className="space-y-2 p-3 bg-tertiary/20 rounded-lg border border-border/50">
                        <p className="text-xs font-bold text-heading">Opciones de Alternativas:</p>
                        {contenido.opciones_alternativas.map((alt) => (
                            <div key={alt.id} className="flex items-center gap-2">
                                <span className="w-6 h-6 rounded-md bg-surface border border-border font-bold text-xs flex items-center justify-center text-heading select-none">
                                    {alt.letra}
                                </span>
                                <input
                                    type="text"
                                    value={alt.texto}
                                    onChange={(e) => handleUpdateAlternativa(alt.id, e.target.value)}
                                    placeholder={`Texto de la alternativa ${alt.letra}...`}
                                    className="flex-1 bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                                />
                                <button
                                    type="button"
                                    onClick={() => handleRemoveAlternativa(alt.id)}
                                    className="p-1.5 text-placeholder hover:text-error"
                                >
                                    <Trash2Icon size={14} />
                                </button>
                            </div>
                        ))}
                        <button
                            type="button"
                            onClick={handleAddAlternativa}
                            className="flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary/80 pt-1"
                        >
                            <PlusIcon size={14} />
                            <span>Agregar Alternativa</span>
                        </button>
                    </div>
                )}

                {/* MODALIDAD: SUB-INCISOS */}
                {contenido.modalidad === 'SUB_INCISOS' && (
                    <div className="space-y-3 pt-2">
                        <div className="flex items-center justify-between">
                            <p className="text-xs font-bold text-heading">Sub-Incisos de la Pregunta:</p>
                            <button
                                type="button"
                                onClick={handleAddSubInciso}
                                className="flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary/80"
                            >
                                <PlusIcon size={14} />
                                <span>Agregar Sub-Inciso</span>
                            </button>
                        </div>

                        {contenido.sub_incisos.map((sub) => (
                            <div key={sub.id} className="p-3 bg-tertiary/20 rounded-lg border border-border/60 space-y-2">
                                <div className="flex items-center gap-2">
                                    <input
                                        type="text"
                                        value={sub.letra}
                                        onChange={(e) => handleUpdateSubInciso(sub.id, 'letra', e.target.value)}
                                        className="w-10 text-center font-bold bg-surface border border-border rounded-lg py-1 text-xs text-heading"
                                    />
                                    <input
                                        type="text"
                                        value={sub.puntaje}
                                        onChange={(e) => handleUpdateSubInciso(sub.id, 'puntaje', e.target.value)}
                                        placeholder="0.4 puntos"
                                        className="w-28 bg-surface border border-border rounded-lg px-2.5 py-1 text-xs text-heading font-medium"
                                    />
                                    <select
                                        value={sub.tipo_respuesta}
                                        onChange={(e) => handleUpdateSubInciso(sub.id, 'tipo_respuesta', e.target.value)}
                                        className="bg-surface border border-border rounded-lg px-2 py-1 text-xs text-heading"
                                    >
                                        <option value="LINEAS_PUNTEADAS">Líneas punteadas</option>
                                        <option value="CUADRO_TEXTO">Recuadro</option>
                                    </select>
                                    <input
                                        type="number"
                                        min={1}
                                        max={10}
                                        value={sub.cantidad_lineas || 3}
                                        onChange={(e) => handleUpdateSubInciso(sub.id, 'cantidad_lineas', parseInt(e.target.value) || 1)}
                                        title="Cantidad de líneas"
                                        className="w-14 text-center bg-surface border border-border rounded-lg py-1 text-xs text-heading"
                                    />
                                    <span className="text-micro text-neutral hidden sm:inline">líneas</span>
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveSubInciso(sub.id)}
                                        className="p-1 text-placeholder hover:text-error ml-auto"
                                    >
                                        <Trash2Icon size={14} />
                                    </button>
                                </div>
                                <input
                                    type="text"
                                    value={sub.enunciado}
                                    onChange={(e) => handleUpdateSubInciso(sub.id, 'enunciado', e.target.value)}
                                    placeholder="Enunciado del sub-inciso (ej. El código tiene una cohesión ... porque ...)"
                                    className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                                />
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};
