import React, { useRef } from 'react';
import type { ImagenFiguraPayload } from '@core/types/template.types';
import { BlockControls } from './BlockControls';
import { ImageIcon, Trash2Icon } from '@components/icons/react/Icons';

interface ImagenFiguraBloqueProps {
    contenido: ImagenFiguraPayload;
    saltoPagina?: boolean;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
    onChange: (updated: ImagenFiguraPayload) => void;
    onMoveUp?: () => void;
    onMoveDown?: () => void;
    onDuplicate?: () => void;
    onDelete?: () => void;
    onTogglePageBreak?: () => void;
}

export const ImagenFiguraBloque: React.FC<ImagenFiguraBloqueProps> = ({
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
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === 'string') {
                onChange({ ...contenido, url: reader.result });
            }
        };
        reader.readAsDataURL(file);
    };

    return (
        <div className="bg-surface border border-border rounded-xl shadow-xs overflow-hidden">
            <BlockControls
                title="Imagen / Diagrama"
                badge="Figura"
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
                {contenido.url ? (
                    <div className="space-y-3">
                        <div className="flex items-center justify-center p-3 bg-tertiary/30 rounded-lg border border-border/50 relative group">
                            <img
                                src={contenido.url}
                                alt="Figura"
                                className="max-h-56 object-contain rounded-md shadow-2xs"
                                style={{ width: `${contenido.ancho_porcentaje || 80}%` }}
                            />
                            <button
                                type="button"
                                onClick={() => onChange({ ...contenido, url: '' })}
                                title="Cambiar o eliminar imagen"
                                className="absolute top-2 right-2 p-1.5 bg-surface text-error border border-border rounded-lg shadow-sm hover:bg-error hover:text-white transition-colors"
                            >
                                <Trash2Icon size={14} />
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="sm:col-span-2">
                                <label className="block text-xs font-medium text-neutral mb-1">
                                    Epígrafe / Leyenda de la Figura
                                </label>
                                <input
                                    type="text"
                                    value={contenido.epigrafe}
                                    onChange={(e) => onChange({ ...contenido, epigrafe: e.target.value })}
                                    placeholder="Figura 1. Diagrama preliminar de clases"
                                    className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-neutral mb-1">
                                    Ancho ({contenido.ancho_porcentaje || 80}%)
                                </label>
                                <input
                                    type="range"
                                    min={30}
                                    max={100}
                                    step={5}
                                    value={contenido.ancho_porcentaje || 80}
                                    onChange={(e) =>
                                        onChange({ ...contenido, ancho_porcentaje: parseInt(e.target.value) })
                                    }
                                    className="w-full mt-2 accent-primary cursor-pointer"
                                />
                            </div>
                        </div>
                    </div>
                ) : (
                    <div
                        onClick={() => fileInputRef.current?.click()}
                        className="border-2 border-dashed border-border/80 hover:border-primary/50 hover:bg-primary/5 p-6 rounded-xl text-center cursor-pointer transition-colors select-none"
                    >
                        <ImageIcon size={32} className="mx-auto text-placeholder mb-2" />
                        <p className="text-xs font-bold text-heading">Haga clic para subir una imagen o diagrama</p>
                        <p className="text-micro text-neutral mt-0.5">Soporta PNG, JPG y WebP (diagramas UML, capturas, esquemas)</p>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleFileChange}
                            className="hidden"
                        />
                    </div>
                )}
            </div>
        </div>
    );
};
