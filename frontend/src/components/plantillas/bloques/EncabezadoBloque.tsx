import React from 'react';
import type { EncabezadoInstitucionalPayload } from '@core/types/template.types';
import { BlockControls } from './BlockControls';

interface EncabezadoBloqueProps {
    contenido: EncabezadoInstitucionalPayload;
    saltoPagina?: boolean;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
    onChange: (updated: EncabezadoInstitucionalPayload) => void;
    onMoveUp?: () => void;
    onMoveDown?: () => void;
    onDuplicate?: () => void;
    onDelete?: () => void;
    onTogglePageBreak?: () => void;
}

export const EncabezadoBloque: React.FC<EncabezadoBloqueProps> = ({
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
    const handleChange = (field: keyof EncabezadoInstitucionalPayload, value: any) => {
        onChange({ ...contenido, [field]: value });
    };

    return (
        <div className="bg-surface border border-border rounded-xl shadow-xs overflow-hidden">
            <BlockControls
                title="Encabezado Institucional"
                badge="Identidad Oficial"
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
                {/* Opciones del logo */}
                <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-tertiary/20 rounded-lg border border-border/50">
                    <div className="flex items-center gap-3">
                        <img
                            src="/img/logos/utalca-logo.png"
                            alt="Logo UTalca"
                            className="w-10 h-10 object-contain"
                        />
                        <div>
                            <p className="text-xs font-bold text-heading">Logo Universidad de Talca</p>
                            <p className="text-micro text-neutral">Se mostrará en la cabecera central del documento.</p>
                        </div>
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={contenido.mostrar_logo}
                            onChange={(e) => handleChange('mostrar_logo', e.target.checked)}
                            className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                        />
                        <span className="text-xs font-medium text-heading">Mostrar en PDF</span>
                    </label>
                </div>

                {/* Título de la evaluación */}
                <div>
                    <label className="block text-xs font-bold text-heading mb-1">
                        Título de la Evaluación
                    </label>
                    <input
                        type="text"
                        value={contenido.titulo_evaluacion}
                        onChange={(e) => handleChange('titulo_evaluacion', e.target.value)}
                        placeholder="Ej. CONTROL UNIDAD 1: FUNDAMENTOS DE DISEÑO"
                        className="w-full bg-surface border border-border rounded-lg px-3 py-2 text-sm text-heading font-semibold focus:outline-none focus:ring-2 focus:ring-primary shadow-2xs"
                    />
                </div>

                {/* Fila: Asignatura y Código */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-neutral mb-1">
                            Asignatura
                        </label>
                        <input
                            type="text"
                            value={contenido.asignatura}
                            onChange={(e) => handleChange('asignatura', e.target.value)}
                            className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-neutral mb-1">
                            Código / Periodo
                        </label>
                        <input
                            type="text"
                            value={contenido.codigo_asignatura}
                            onChange={(e) => handleChange('codigo_asignatura', e.target.value)}
                            placeholder="COMP-412"
                            className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                </div>

                {/* Fila: Docente y Fecha */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label className="block text-xs font-medium text-neutral mb-1">
                            Profesor / Docente
                        </label>
                        <input
                            type="text"
                            value={contenido.docente}
                            onChange={(e) => handleChange('docente', e.target.value)}
                            className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-neutral mb-1">
                            Fecha de Aplicación
                        </label>
                        <input
                            type="text"
                            value={contenido.fecha}
                            onChange={(e) => handleChange('fecha', e.target.value)}
                            className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                </div>

                {/* Fila: Facultad y Carrera */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label className="block text-xs font-medium text-neutral mb-1">
                            Facultad
                        </label>
                        <input
                            type="text"
                            value={contenido.facultad}
                            onChange={(e) => handleChange('facultad', e.target.value)}
                            className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-neutral mb-1">
                            Carrera / Escuela
                        </label>
                        <input
                            type="text"
                            value={contenido.carrera}
                            onChange={(e) => handleChange('carrera', e.target.value)}
                            className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                </div>

                {/* Fila: Puntaje, Exigencia y Tiempo */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-border/40">
                    <div>
                        <label className="block text-xs font-medium text-neutral mb-1">
                            Puntaje Total
                        </label>
                        <input
                            type="text"
                            value={contenido.puntaje_total}
                            onChange={(e) => handleChange('puntaje_total', e.target.value)}
                            placeholder="6.0 puntos"
                            className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-neutral mb-1">
                            Escala / Exigencia
                        </label>
                        <input
                            type="text"
                            value={contenido.exigencia}
                            onChange={(e) => handleChange('exigencia', e.target.value)}
                            placeholder="60% para Nota 4.0"
                            className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-neutral mb-1">
                            Tiempo Estimado
                        </label>
                        <input
                            type="text"
                            value={contenido.tiempo_estimado}
                            onChange={(e) => handleChange('tiempo_estimado', e.target.value)}
                            placeholder="90 minutos"
                            className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};
