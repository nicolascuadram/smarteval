import React from 'react';
import type { SeccionTituloPayload } from '@core/types/template.types';
import { BlockControls } from './BlockControls';

interface SeccionTituloBloqueProps {
    contenido: SeccionTituloPayload;
    saltoPagina?: boolean;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
    onChange: (updated: SeccionTituloPayload) => void;
    onMoveUp?: () => void;
    onMoveDown?: () => void;
    onDuplicate?: () => void;
    onDelete?: () => void;
    onTogglePageBreak?: () => void;
}

export const SeccionTituloBloque: React.FC<SeccionTituloBloqueProps> = ({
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
    const handleChange = (field: keyof SeccionTituloPayload, value: any) => {
        onChange({ ...contenido, [field]: value });
    };

    return (
        <div className="bg-surface border border-border rounded-xl shadow-xs overflow-hidden">
            <BlockControls
                title="Título de Sección"
                badge="Separador Temático"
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
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                        <label className="block text-xs font-medium text-neutral mb-1">
                            N° / Prefijo
                        </label>
                        <input
                            type="text"
                            value={contenido.numero_seccion}
                            onChange={(e) => handleChange('numero_seccion', e.target.value)}
                            placeholder="1 ó Parte I"
                            className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                    <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-heading mb-1">
                            Nombre de la Sección
                        </label>
                        <input
                            type="text"
                            value={contenido.titulo}
                            onChange={(e) => handleChange('titulo', e.target.value)}
                            placeholder="Ej. Diseño Modular y Cohesión"
                            className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-neutral mb-1">
                            Puntaje Sección
                        </label>
                        <input
                            type="text"
                            value={contenido.puntaje_seccion}
                            onChange={(e) => handleChange('puntaje_seccion', e.target.value)}
                            placeholder="3.0 puntos"
                            className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-medium text-neutral mb-1">
                        Instrucciones u Orientación de la Sección (Opcional)
                    </label>
                    <input
                        type="text"
                        value={contenido.descripcion}
                        onChange={(e) => handleChange('descripcion', e.target.value)}
                        placeholder="Ej. Responda con precisión justificando cada afirmación..."
                        className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                </div>
            </div>
        </div>
    );
};
