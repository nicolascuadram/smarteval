import React from 'react';
import type { MetadatosActividadPayload } from '@core/types/template.types';
import { BlockControls } from './BlockControls';

interface MetadatosActividadBloqueProps {
    contenido: MetadatosActividadPayload;
    saltoPagina?: boolean;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
    onChange: (updated: MetadatosActividadPayload) => void;
    onMoveUp?: () => void;
    onMoveDown?: () => void;
    onDuplicate?: () => void;
    onDelete?: () => void;
    onTogglePageBreak?: () => void;
}

export const MetadatosActividadBloque: React.FC<MetadatosActividadBloqueProps> = ({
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
    const handleChange = (field: keyof MetadatosActividadPayload, value: any) => {
        onChange({ ...contenido, [field]: value });
    };

    return (
        <div className="bg-surface border border-border rounded-xl shadow-xs overflow-hidden">
            <BlockControls
                title="Metadatos de la Actividad"
                badge="Guía / Laboratorio"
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
                <div>
                    <label className="block text-xs font-bold text-heading mb-1">
                        Objetivo de Aprendizaje
                    </label>
                    <textarea
                        rows={2}
                        value={contenido.objetivo}
                        onChange={(e) => handleChange('objetivo', e.target.value)}
                        placeholder="Ej. Aplicar los conceptos fundamentales de diseño modular para resolver un problema de arquitectura de software."
                        className="w-full bg-surface border border-border rounded-lg p-2.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary shadow-2xs"
                    />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label className="block text-xs font-medium text-neutral mb-1">
                            Metodología
                        </label>
                        <input
                            type="text"
                            value={contenido.metodologia}
                            onChange={(e) => handleChange('metodologia', e.target.value)}
                            placeholder="Trabajo individual / Trabajo grupal"
                            className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-neutral mb-1">
                            Herramientas Requeridas
                        </label>
                        <input
                            type="text"
                            value={contenido.herramientas}
                            onChange={(e) => handleChange('herramientas', e.target.value)}
                            placeholder="Visual Studio Code, StarUML, GitHub"
                            className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label className="block text-xs font-medium text-neutral mb-1">
                            Escala de Evaluación
                        </label>
                        <input
                            type="text"
                            value={contenido.escala_evaluacion}
                            onChange={(e) => handleChange('escala_evaluacion', e.target.value)}
                            placeholder="Escala de 1 a 7"
                            className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-neutral mb-1">
                            Canal / Lugar de Entrega
                        </label>
                        <input
                            type="text"
                            value={contenido.canal_entrega}
                            onChange={(e) => handleChange('canal_entrega', e.target.value)}
                            placeholder="SmartEval / Educandus"
                            className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};
