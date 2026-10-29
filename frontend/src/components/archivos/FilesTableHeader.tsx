import React from 'react';
import type { Evaluacion, TipoDocumentoAcademico } from '@core/types/database.types';
import { SearchInput } from '@components/ui';
import { EyeIcon, EyeOffIcon, ListFilterIcon, PlusIcon } from '@components/icons/react/Icons';

interface FilesTableHeaderProps {
    evaluation: Evaluacion | null;
    togglingEvalVisibility: boolean;
    onToggleEvaluationVisibility: () => void;
    onUploadClick: () => void;
    search: string;
    onSearchChange: (value: string) => void;
    showFilterMenu: boolean;
    onToggleFilterMenu: () => void;
    tipoFilter: string;
    onSelectTipoFilter: (tipo: string) => void;
    estadoFilter: string;
    onSelectEstadoFilter: (estado: string) => void;
    formatTipoDoc: (tipo: TipoDocumentoAcademico) => string;
}

export const FilesTableHeader: React.FC<FilesTableHeaderProps> = ({
    evaluation,
    togglingEvalVisibility,
    onToggleEvaluationVisibility,
    onUploadClick,
    search,
    onSearchChange,
    showFilterMenu,
    onToggleFilterMenu,
    tipoFilter,
    onSelectTipoFilter,
    estadoFilter,
    onSelectEstadoFilter,
    formatTipoDoc,
}) => {
    return (
        <>
            {/* Header de la sección */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <div className="flex flex-wrap items-center gap-3">
                        <h1 className="text-2xl sm:text-3xl font-bold text-heading tracking-tight">Archivos</h1>
                        {evaluation && (
                            <button
                                type="button"
                                onClick={onToggleEvaluationVisibility}
                                disabled={togglingEvalVisibility}
                                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-colors shadow-2xs cursor-pointer disabled:opacity-50 ${
                                    evaluation.estado === 'VISIBLE'
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                        : 'bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200'
                                }`}
                                title={
                                    evaluation.estado === 'VISIBLE'
                                        ? 'La evaluación es visible para estudiantes. Haz clic para ocultarla.'
                                        : 'La evaluación está oculta para estudiantes. Haz clic para hacerla visible.'
                                }
                            >
                                {evaluation.estado === 'VISIBLE' ? (
                                    <>
                                        <EyeIcon size={13} />
                                        <span>Evaluación: Visible</span>
                                    </>
                                ) : (
                                    <>
                                        <EyeOffIcon size={13} />
                                        <span>Evaluación: Oculta</span>
                                    </>
                                )}
                            </button>
                        )}
                    </div>
                    <p className="text-sm text-neutral mt-1">Gestiona el material académico de tu evaluación.</p>
                </div>

                <button
                    onClick={onUploadClick}
                    className="btn btn-primary flex items-center justify-center gap-2 self-start sm:self-auto px-5 py-2.5 rounded-xl shadow-xs cursor-pointer"
                >
                    <PlusIcon size={18} />
                    <span>Nuevo Archivo</span>
                </button>
            </div>

            {/* Barra de Búsqueda y Filtro */}
            <div className="flex justify-between items-center gap-3">
                <SearchInput
                    value={search}
                    onChange={onSearchChange}
                    placeholder="Buscar archivos..."
                    className="flex-1 max-w-md"
                />

                <div className="relative">
                    <button
                        onClick={onToggleFilterMenu}
                        className={`btn-filter ${tipoFilter !== 'ALL' || estadoFilter !== 'ALL' ? 'text-primary' : 'text-heading'
                            }`}
                    >
                        <ListFilterIcon size={16} />
                        <span className="text-sm">Filtrar</span>
                    </button>

                    {showFilterMenu && (
                        <div className="absolute right-0 mt-2 w-56 bg-white border border-border rounded-xl shadow-lg p-3 z-30 animate-in fade-in duration-100 flex flex-col gap-2">
                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-wider text-placeholder px-2 mb-1">
                                    Tipo de Documento
                                </p>
                                <div className="flex flex-col gap-0.5">
                                    {['ALL', 'DOCUMENTO', 'INSTRUMENTO', 'APOYO'].map((t) => (
                                        <button
                                            key={t}
                                            onClick={() => onSelectTipoFilter(t)}
                                            className={`w-full text-left px-2 py-1 text-xs rounded-lg font-medium cursor-pointer ${tipoFilter === t ? 'bg-primary/10 text-primary font-bold' : 'text-neutral hover:bg-tertiary'
                                                }`}
                                        >
                                            {t === 'ALL' ? 'Todos los tipos' : formatTipoDoc(t as any)}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <hr className="border-border/60" />
                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-wider text-placeholder px-2 mb-1">
                                    Estado
                                </p>
                                <div className="flex flex-col gap-0.5">
                                    {['ALL', 'Visible', 'Oculto', 'Programado'].map((st) => (
                                        <button
                                            key={st}
                                            onClick={() => onSelectEstadoFilter(st)}
                                            className={`w-full text-left px-2 py-1 text-xs rounded-lg font-medium cursor-pointer ${estadoFilter === st ? 'bg-primary/10 text-primary font-bold' : 'text-neutral hover:bg-tertiary'
                                                }`}
                                        >
                                            {st === 'ALL' ? 'Todos los estados' : st}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
};
