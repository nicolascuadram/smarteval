import React from 'react';
import type { EstadoVisibilidadArchivo } from '../../../../types/database.types';
import {
    ArrowLeftIcon,
    EyeIcon,
    EyeOffIcon,
    ClockIcon,
    DownloadIcon,
    CheckIcon,
    SplitIcon,
} from '../../../icons/react/Icons';

interface TemplateHeaderProps {
    titulo: string;
    courseName?: string;
    viewMode: 'EDITOR' | 'SPLIT' | 'PREVIEW';
    isDirty: boolean;
    isInitialSaving: boolean;
    saving: boolean;
    estadoVisibilidad: EstadoVisibilidadArchivo;
    onEstadoVisibilidadChange: (val: EstadoVisibilidadArchivo) => void;
    isEvaluationDoc?: boolean;
    onGenerateInstrument?: () => void;
    onNavigateBack: () => void;
    onTituloChange: (val: string) => void;
    onViewModeChange: (mode: 'EDITOR' | 'SPLIT' | 'PREVIEW') => void;
    onDownload: () => void;
    onSave: () => void;
}

export const TemplateHeader: React.FC<TemplateHeaderProps> = ({
    titulo,
    courseName,
    viewMode,
    isDirty,
    isInitialSaving,
    saving,
    estadoVisibilidad,
    onEstadoVisibilidadChange,
    onNavigateBack,
    onTituloChange,
    onViewModeChange,
    onDownload,
    onSave,
}) => {
    const handleToggleVisibility = () => {
        const next: EstadoVisibilidadArchivo =
            estadoVisibilidad === 'VISIBLE' ? 'OCULTO' : 'VISIBLE';
        onEstadoVisibilidadChange(next);
    };

    return (
        <div className="bg-white border border-border rounded-2xl shadow-xs px-4 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0 z-20">
            <div className="flex items-center gap-3">
                <button
                    type="button"
                    onClick={onNavigateBack}
                    className="p-2 rounded-xl border border-border text-neutral hover:bg-tertiary hover:text-heading transition-colors cursor-pointer"
                    title="Volver a los archivos"
                >
                    <ArrowLeftIcon size={18} />
                </button>
                <div>
                    <div className="flex items-center gap-2">
                        <input
                            type="text"
                            value={titulo}
                            onChange={(e) => onTituloChange(e.target.value)}
                            placeholder="Título del Documento..."
                            className="text-lg sm:text-xl max-w-72 font-bold text-heading border-b border-transparent hover:border-border focus:border-primary focus:outline-none px-1 rounded transition-colors"
                        />
                    </div>
                    {courseName && (
                        <p className="text-xs text-neutral px-1">
                            {courseName}
                        </p>
                    )}
                </div>
            </div>

            {/* Controles de vista y acciones */}
            <div className="flex flex-wrap items-center gap-2.5">
                {/* Selector compacto de visibilidad */}
                <button
                    type="button"
                    onClick={handleToggleVisibility}
                    disabled={saving || isInitialSaving}
                    title={
                        estadoVisibilidad === 'VISIBLE'
                            ? 'Actualmente Visible para estudiantes. Haz clic para cambiar a Oculto (recuerda Guardar).'
                            : estadoVisibilidad === 'PROGRAMADO'
                            ? 'Actualmente Programado. Haz clic para cambiar a Visible (recuerda Guardar).'
                            : 'Actualmente Oculto (privado). Haz clic para cambiar a Visible (recuerda Guardar).'
                    }
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer disabled:opacity-50 ${
                        estadoVisibilidad === 'VISIBLE'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            : estadoVisibilidad === 'PROGRAMADO'
                            ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                            : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                    }`}
                >
                    {estadoVisibilidad === 'VISIBLE' ? (
                        <>
                            <EyeIcon size={14} />
                            <span>Visible</span>
                        </>
                    ) : estadoVisibilidad === 'PROGRAMADO' ? (
                        <>
                            <ClockIcon size={14} />
                            <span>Programado</span>
                        </>
                    ) : (
                        <>
                            <EyeOffIcon size={14} />
                            <span>Oculto</span>
                        </>
                    )}
                </button>

                {/* Selector de modo de vista */}
                <div className="flex items-center bg-tertiary/60 p-1 rounded-xl border border-border/70 text-xs font-medium">
                    <button
                        type="button"
                        onClick={() => onViewModeChange('EDITOR')}
                        className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${viewMode === 'EDITOR'
                                ? 'bg-white text-heading font-bold shadow-xs'
                                : 'text-neutral hover:text-heading'
                            }`}
                    >
                        Editor
                    </button>
                    <button
                        type="button"
                        onClick={() => onViewModeChange('SPLIT')}
                        className={`hidden sm:flex items-center gap-1 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${viewMode === 'SPLIT'
                                ? 'bg-white text-heading font-bold shadow-xs'
                                : 'text-neutral hover:text-heading'
                            }`}
                    >
                        <SplitIcon size={14} />
                        <span>Dividido</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => onViewModeChange('PREVIEW')}
                        className={`flex items-center gap-1 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${viewMode === 'PREVIEW'
                                ? 'bg-white text-heading font-bold shadow-xs'
                                : 'text-neutral hover:text-heading'
                            }`}
                    >
                        <EyeIcon size={14} />
                        <span>Vista Previa</span>
                    </button>
                </div>

                {/* Indicador de estado de guardado */}
                {isInitialSaving ? (
                    <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-primary bg-primary/10 border border-primary/20 px-2.5 py-1 rounded-lg">
                        <div className="w-2 h-2 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                        Guardando inicial...
                    </span>
                ) : isDirty ? (
                    <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200/80 px-2.5 py-1 rounded-lg">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                        Cambios sin guardar
                    </span>
                ) : (
                    <span className="hidden sm:inline-flex items-center gap-1 text-xs text-neutral/70 px-2 py-1">
                        <CheckIcon size={14} className="text-emerald-500" />
                        Guardado
                    </span>
                )}

                {/* Botón Descargar borrador */}
                <button
                    type="button"
                    onClick={onDownload}
                    disabled={isInitialSaving}
                    title="Descargar PDF en tu equipo"
                    className="btn btn-sm btn-secondary disabled:opacity-50"
                >
                    <DownloadIcon size={15} />
                    <span className="hidden md:inline">Descargar PDF</span>
                </button>

                {/* Botón Guardar en SmartEval */}
                <button
                    type="button"
                    onClick={onSave}
                    disabled={saving || isInitialSaving}
                    className="btn btn-sm btn-primary disabled:opacity-50"
                >
                    {saving || isInitialSaving ? (
                        <>
                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            <span>{isInitialSaving ? 'Inicializando...' : 'Compilando...'}</span>
                        </>
                    ) : (
                        <>
                            <CheckIcon size={16} />
                            <span>Guardar</span>
                        </>
                    )}
                </button>
            </div>
        </div>
    );
};
