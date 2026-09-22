import React from 'react';
import {
    ArrowLeftIcon,
    EyeIcon,
    DownloadIcon,
    CheckIcon,
    SplitIcon,
    SparklesIcon,
} from '../../../icons/react/Icons';

interface TemplateHeaderProps {
    titulo: string;
    courseName?: string;
    viewMode: 'EDITOR' | 'SPLIT' | 'PREVIEW';
    isDirty: boolean;
    isInitialSaving: boolean;
    saving: boolean;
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
    isEvaluationDoc = false,
    onGenerateInstrument,
    onNavigateBack,
    onTituloChange,
    onViewModeChange,
    onDownload,
    onSave,
}) => {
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
                {/* Selector de modo de vista */}
                <div className="flex items-center bg-tertiary/60 p-1 rounded-xl border border-border/70 text-xs font-medium">
                    <button
                        type="button"
                        onClick={() => onViewModeChange('EDITOR')}
                        className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                            viewMode === 'EDITOR'
                                ? 'bg-white text-heading font-bold shadow-xs'
                                : 'text-neutral hover:text-heading'
                        }`}
                    >
                        Editor
                    </button>
                    <button
                        type="button"
                        onClick={() => onViewModeChange('SPLIT')}
                        className={`hidden sm:flex items-center gap-1 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                            viewMode === 'SPLIT'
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
                        className={`flex items-center gap-1 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                            viewMode === 'PREVIEW'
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

                {/* Botón Generar Instrumento con IA (Flujo encadenado) */}
                {isEvaluationDoc && onGenerateInstrument && (
                    <button
                        type="button"
                        onClick={onGenerateInstrument}
                        disabled={isInitialSaving}
                        title="Crear rúbrica analítica o pauta de cotejo con IA a partir de esta evaluación"
                        className="btn btn-sm inline-flex items-center gap-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200/80 px-3 py-1.5 rounded-xl font-bold text-xs transition-colors cursor-pointer shadow-2xs"
                    >
                        <SparklesIcon size={14} className="text-indigo-600" />
                        <span className="hidden sm:inline">Generar Instrumento IA</span>
                    </button>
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
