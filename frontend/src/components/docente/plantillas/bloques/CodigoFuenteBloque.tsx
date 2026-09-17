import React from 'react';
import type { CodigoFuentePayload } from '../../../../types/template.types';
import { BlockControls } from './BlockControls';

interface CodigoFuenteBloqueProps {
    contenido: CodigoFuentePayload;
    saltoPagina?: boolean;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
    onChange: (updated: CodigoFuentePayload) => void;
    onMoveUp?: () => void;
    onMoveDown?: () => void;
    onDuplicate?: () => void;
    onDelete?: () => void;
    onTogglePageBreak?: () => void;
}

export const CodigoFuenteBloque: React.FC<CodigoFuenteBloqueProps> = ({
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
    const handleChange = (field: keyof CodigoFuentePayload, value: any) => {
        onChange({ ...contenido, [field]: value });
    };

    return (
        <div className="bg-white border border-border rounded-xl shadow-xs overflow-hidden">
            <BlockControls
                title="Fragmento de Código"
                badge="Monospace"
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label className="block text-xs font-medium text-neutral mb-1">
                            Título / Archivo / Clase (Opcional)
                        </label>
                        <input
                            type="text"
                            value={contenido.titulo_archivo}
                            onChange={(e) => handleChange('titulo_archivo', e.target.value)}
                            placeholder="class InformePresupuestario.cs"
                            className="w-full bg-white border border-border rounded-lg px-3 py-1.5 text-xs text-heading font-mono focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-neutral mb-1">
                            Lenguaje
                        </label>
                        <select
                            value={contenido.lenguaje}
                            onChange={(e) => handleChange('lenguaje', e.target.value)}
                            className="w-full bg-white border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                        >
                            <option value="csharp">C# / Java</option>
                            <option value="python">Python</option>
                            <option value="typescript">TypeScript / JavaScript</option>
                            <option value="sql">SQL / Postgres</option>
                            <option value="otro">Pseudocódigo / Otro</option>
                        </select>
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-bold text-heading mb-1">
                        Código Fuente
                    </label>
                    <textarea
                        rows={6}
                        value={contenido.codigo}
                        onChange={(e) => handleChange('codigo', e.target.value)}
                        placeholder={`class MiClase {\n    void metodo() {\n        // ...\n    }\n}`}
                        className="w-full bg-slate-900 text-slate-100 font-mono rounded-lg p-3 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary shadow-inner"
                    />
                </div>
            </div>
        </div>
    );
};
