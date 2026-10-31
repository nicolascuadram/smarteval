import React from 'react';
import type { DatosEstudiantePayload } from '@core/types/template.types';
import { BlockControls } from './BlockControls';

interface DatosEstudianteBloqueProps {
    contenido: DatosEstudiantePayload;
    saltoPagina?: boolean;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
    onChange: (updated: DatosEstudiantePayload) => void;
    onMoveUp?: () => void;
    onMoveDown?: () => void;
    onDuplicate?: () => void;
    onDelete?: () => void;
    onTogglePageBreak?: () => void;
}

export const DatosEstudianteBloque: React.FC<DatosEstudianteBloqueProps> = ({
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
    const handleChange = (field: keyof DatosEstudiantePayload, value: any) => {
        onChange({ ...contenido, [field]: value });
    };

    return (
        <div className="bg-surface border border-border rounded-xl shadow-xs overflow-hidden">
            <BlockControls
                title="Identificación del Estudiante"
                badge="Recuadro Formal"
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
                <p className="text-xs text-neutral">
                    Configura los campos del recuadro formal de identificación para la portada del examen o entrega:
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-2">
                    <label className="flex items-center gap-2 cursor-pointer select-none bg-tertiary/30 p-2.5 rounded-lg border border-border/60">
                        <input
                            type="checkbox"
                            checked={contenido.mostrar_nombre}
                            onChange={(e) => handleChange('mostrar_nombre', e.target.checked)}
                            className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                        />
                        <span className="text-xs font-medium text-heading">Nombre</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer select-none bg-tertiary/30 p-2.5 rounded-lg border border-border/60">
                        <input
                            type="checkbox"
                            checked={contenido.mostrar_rut}
                            onChange={(e) => handleChange('mostrar_rut', e.target.checked)}
                            className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                        />
                        <span className="text-xs font-medium text-heading">RUT</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer select-none bg-tertiary/30 p-2.5 rounded-lg border border-border/60">
                        <input
                            type="checkbox"
                            checked={Boolean(contenido.mostrar_matricula)}
                            onChange={(e) => handleChange('mostrar_matricula', e.target.checked)}
                            className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                        />
                        <span className="text-xs font-medium text-heading">Matrícula</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer select-none bg-tertiary/30 p-2.5 rounded-lg border border-border/60">
                        <input
                            type="checkbox"
                            checked={contenido.mostrar_seccion}
                            onChange={(e) => handleChange('mostrar_seccion', e.target.checked)}
                            className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                        />
                        <span className="text-xs font-medium text-heading">Sección / Grupo</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer select-none bg-tertiary/30 p-2.5 rounded-lg border border-border/60">
                        <input
                            type="checkbox"
                            checked={contenido.mostrar_numero_copia}
                            onChange={(e) => handleChange('mostrar_numero_copia', e.target.checked)}
                            className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                        />
                        <span className="text-xs font-medium text-heading">N° Copia / Asiento</span>
                    </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div>
                        <label className="block text-xs font-medium text-neutral mb-1">
                            Etiqueta Sección
                        </label>
                        <input
                            type="text"
                            value={contenido.etiqueta_seccion || 'SECCION:'}
                            onChange={(e) => handleChange('etiqueta_seccion', e.target.value)}
                            className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-neutral mb-1">
                            Texto Placeholder Nombre
                        </label>
                        <input
                            type="text"
                            value={contenido.texto_nombre_placeholder || 'NOMBRE (NO LLENAR):'}
                            onChange={(e) => handleChange('texto_nombre_placeholder', e.target.value)}
                            className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};
