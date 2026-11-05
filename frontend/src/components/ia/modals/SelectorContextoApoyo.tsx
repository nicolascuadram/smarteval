import React, { useMemo } from 'react';
import {
    PDFIcon,
    FileTextIcon,
    TableIcon,
    FileCodeIcon,
    ImageIcon,
} from '@components/icons/react/Icons';
import type { Archivo } from '@core/types/database.types';
import { getFileCategory, isIndexableFileType } from '@core/utils/fileClassification';

export interface SelectorContextoApoyoProps {
    files: Archivo[];
    selectedIds: string[];
    onToggle: (id: string) => void;
    onSelectAll: () => void;
    onDeselectAll: () => void;
    tituloPaso?: string;
    descripcion?: string;
}

export const SelectorContextoApoyo: React.FC<SelectorContextoApoyoProps> = ({
    files,
    selectedIds,
    onToggle,
    onSelectAll,
    onDeselectAll,
    tituloPaso = 'Documentos de Contexto (Opcional)',
    descripcion,
}) => {
    // Filtro estricto interno: Exclusivamente archivos tipo 'APOYO' que sean aptos para indexación RAG
    const supportFiles = useMemo(() => {
        return files.filter(
            (f) => f.tipo_documento === 'APOYO' && isIndexableFileType(f)
        );
    }, [files]);

    const defaultDescripcion =
        'Selecciona las diapositivas, apuntes o guías de apoyo de la asignatura para que la IA utilice la misma terminología, fórmulas y métodos enseñados en clases. Si no seleccionas ninguno, el modelo responderá basándose en su conocimiento general.';

    const selectedCount = supportFiles.filter((f) => selectedIds.includes(f.id)).length;

    const renderFileIcon = (filename: string, mimeType?: string) => {
        const category = getFileCategory(filename, mimeType);
        switch (category) {
            case 'pdf':
                return <PDFIcon size={14} />;
            case 'spreadsheet':
                return <TableIcon size={14} />;
            case 'code':
                return <FileCodeIcon size={14} />;
            case 'image':
                return <ImageIcon size={14} />;
            case 'document':
            case 'presentation':
            case 'text':
            default:
                return <FileTextIcon size={14} />;
        }
    };

    return (
        <div>
            <div className="flex items-center justify-between mb-1.5">
                <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-heading">
                        {tituloPaso}
                    </label>
                </div>
                {supportFiles.length > 0 && (
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onSelectAll}
                            className="text-micro font-semibold text-primary hover:underline cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary rounded"
                        >
                            Seleccionar todos
                        </button>
                        <span className="text-neutral/30 text-xs">|</span>
                        <button
                            type="button"
                            onClick={onDeselectAll}
                            className="text-micro font-semibold text-neutral hover:text-heading hover:underline cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary rounded"
                        >
                            Deseleccionar
                        </button>
                    </div>
                )}
            </div>

            <p className="text-micro text-neutral mb-2 leading-relaxed">
                {descripcion || defaultDescripcion}
            </p>

            {supportFiles.length > 0 ? (
                <>
                    <div className="border border-border/80 rounded-xl divide-y divide-border/60 max-h-44 overflow-y-auto bg-tertiary/20">
                        {supportFiles.map((f) => {
                            const isChecked = selectedIds.includes(f.id);
                            return (
                                <label
                                    key={f.id}
                                    className={`flex items-center justify-between p-2.5 hover:bg-tertiary/60 cursor-pointer bg-white transition-colors ${
                                        isChecked ? 'bg-primary/5' : ''
                                    }`}
                                >
                                    <div className="flex items-center gap-2.5 min-w-0 flex-1 mr-2">
                                        <input
                                            type="checkbox"
                                            checked={isChecked}
                                            onChange={() => onToggle(f.id)}
                                            className="rounded border-border text-primary focus:ring-primary w-4 h-4 cursor-pointer shrink-0"
                                        />
                                        <div className="p-1.5 bg-secondary/50 text-primary rounded-lg shrink-0">
                                            {renderFileIcon(f.nombre, f.tipo_mime)}
                                        </div>
                                        <span className="text-xs font-medium text-heading truncate" title={f.nombre}>
                                            {f.nombre}
                                        </span>
                                    </div>

                                    <div className="shrink-0">
                                        {f.estado_indexacion === 'SUCCESS' ? (
                                            <span className="text-micro font-semibold px-2 py-0.5 rounded-md bg-success-bg text-success border border-success-border">
                                                Indexado
                                            </span>
                                        ) : f.estado_indexacion === 'PROCESSING' ? (
                                            <span className="text-micro font-semibold px-2 py-0.5 rounded-md bg-warning-bg text-warning border border-warning-border">
                                                Indexando
                                            </span>
                                        ) : (
                                            <span className="text-micro font-medium px-2 py-0.5 rounded-md bg-tertiary text-neutral border border-border/60">
                                                Pendiente
                                            </span>
                                        )}
                                    </div>
                                </label>
                            );
                        })}
                    </div>

                    <div className="mt-1.5 flex items-center justify-between text-micro text-neutral px-1">
                        <span>
                            {selectedCount} documento{selectedCount === 1 ? '' : 's'} de apoyo seleccionado{selectedCount === 1 ? '' : 's'}
                        </span>
                        {selectedCount === 0 && (
                            <span className="text-neutral/70 italic">
                                (Modo autónomo general sin material complementario)
                            </span>
                        )}
                    </div>
                </>
            ) : (
                <div className="p-3.5 rounded-xl bg-tertiary/40 border border-border/70 text-xs text-neutral">
                    No hay documentos de apoyo disponibles en esta evaluación. La IA generará el contenido en base a directrices curriculares y pedagógicas generales.
                </div>
            )}
        </div>
    );
};
