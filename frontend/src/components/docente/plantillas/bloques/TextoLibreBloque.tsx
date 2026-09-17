import React from 'react';
import type { TextoLibrePayload } from '../../../../types/template.types';
import { BlockControls } from './BlockControls';

interface TextoLibreBloqueProps {
    contenido: TextoLibrePayload;
    saltoPagina?: boolean;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
    onChange: (updated: TextoLibrePayload) => void;
    onMoveUp?: () => void;
    onMoveDown?: () => void;
    onDuplicate?: () => void;
    onDelete?: () => void;
    onTogglePageBreak?: () => void;
}

export const TextoLibreBloque: React.FC<TextoLibreBloqueProps> = ({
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
    return (
        <div className="bg-white border border-border rounded-xl shadow-xs overflow-hidden">
            <BlockControls
                title="Texto Libre / Párrafo"
                badge="Anexo / Consideraciones"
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
                <textarea
                    rows={4}
                    value={contenido.contenido}
                    onChange={(e) => onChange({ ...contenido, contenido: e.target.value })}
                    placeholder="Escriba aquí párrafos explicativos, consideraciones especiales o anexos..."
                    className="w-full bg-white border border-border rounded-lg p-2.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary shadow-2xs leading-relaxed"
                />
            </div>
        </div>
    );
};
