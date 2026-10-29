import React from 'react';
import { navigate } from 'astro:transitions/client';
import { useStore } from '@nanostores/react';
import {
    $activeAiGenerations,
    dismissAiGeneration,
    type AiGenerationJob,
} from '@core/stores/aiGenerationStore';
import {
    SparklesIcon,
    CircleCheckIcon,
    AlertCircleIcon,
    XIcon,
    ArrowRightIcon,
} from '@components/icons/react/Icons';

export const AiGenerationWidget: React.FC = () => {
    const jobs = useStore($activeAiGenerations);

    if (!jobs || jobs.length === 0) return null;

    const formatSeconds = (sec: number) => {
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    const formatTipo = (tipo?: string) => {
        if (!tipo) return '';
        const map: Record<string, string> = {
            PRUEBA: 'Prueba',
            LABORATORIO: 'Laboratorio',
            TAREA: 'Tarea',
            PROYECTO: 'Proyecto',
            RUBRICA: 'Rúbrica',
            PAUTA_COTEJO: 'Pauta de Cotejo',
        };
        return map[tipo] || tipo;
    };

    const handleNavigate = (job: AiGenerationJob) => {
        if (job.urlEditor) {
            navigate(job.urlEditor);
            dismissAiGeneration(job.id);
        }
    };

    return (
        <aside
            aria-live="polite"
            aria-label="Progreso de generación con IA"
            className="fixed z-50 pointer-events-none inset-x-4 bottom-4 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-96 flex flex-col-reverse gap-3"
        >
            {jobs.map((job) => {
                const rawPercentage = job.estado === 'COMPLETADO'
                    ? 100
                    : job.porcentaje !== undefined
                    ? job.porcentaje
                    : Math.round((job.pasoActual / job.totalPasos) * 100);
                const progressPercentage = Math.min(100, Math.max(0, rawPercentage));

                return (
                    <div
                        key={job.id}
                        className={`pointer-events-auto rounded-2xl border p-4 shadow-xl backdrop-blur-md bg-white/95 transition-all duration-300 animate-in slide-in-from-bottom-5 fade-in ${
                            job.estado === 'COMPLETADO'
                                ? 'border-emerald-500/40 shadow-emerald-500/15'
                                : job.estado === 'ERROR'
                                ? 'border-red-500/40 shadow-red-500/10'
                                : 'border-primary/30 shadow-primary/10'
                        }`}
                    >
                        {/* Header de la Tarjeta */}
                        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border/40">
                            <div className="flex items-center gap-2 min-w-0">
                                {job.estado === 'GENERANDO' && (
                                    <div className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center animate-pulse shrink-0">
                                        <SparklesIcon size={14} />
                                    </div>
                                )}
                                {job.estado === 'COMPLETADO' && (
                                    <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                                        <CircleCheckIcon size={15} />
                                    </div>
                                )}
                                {job.estado === 'ERROR' && (
                                    <div className="w-6 h-6 rounded-full bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                                        <AlertCircleIcon size={15} />
                                    </div>
                                )}

                                <span className="text-xs font-bold text-heading truncate">
                                    {job.estado === 'GENERANDO' && 'Generando con IA'}
                                    {job.estado === 'COMPLETADO' && '¡Documento Listo!'}
                                    {job.estado === 'ERROR' && 'Error de Generación'}
                                </span>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                                {job.estado === 'GENERANDO' && (
                                    <span className="font-mono text-[11px] font-semibold text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-full">
                                        {formatSeconds(job.segundos)}
                                    </span>
                                )}

                                <button
                                    type="button"
                                    onClick={() => dismissAiGeneration(job.id)}
                                    className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg text-neutral hover:text-heading hover:bg-black/5 transition-colors cursor-pointer shrink-0"
                                    title="Cerrar notificación"
                                    aria-label="Cerrar notificación"
                                >
                                    <XIcon size={15} />
                                </button>
                            </div>
                        </div>

                        {/* Cuerpo Informativo */}
                        <div className="pt-3 pb-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                                {job.tipoEspecifico && (
                                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-tertiary text-neutral shrink-0 border border-border/60 uppercase tracking-wider">
                                        {formatTipo(job.tipoEspecifico)}
                                    </span>
                                )}
                                <h4 className="text-xs font-semibold text-heading truncate" title={job.tituloDocumento}>
                                    {job.tituloDocumento}
                                </h4>
                            </div>

                            <p className="text-[11px] text-neutral mt-1.5 leading-snug transition-all duration-300 min-h-[2.25rem] flex items-center">
                                {job.estado === 'ERROR' ? job.errorMensaje : job.descripcionPaso}
                            </p>

                            {/* Barra de Progreso Dinámica */}
                            {job.estado === 'GENERANDO' && (
                                <div className="mt-3 space-y-1.5">
                                    <div className="flex items-center justify-between text-[11px] text-neutral">
                                        <span className="font-medium text-primary">
                                            Paso {job.pasoActual} de {job.totalPasos}
                                        </span>
                                        <span className="font-semibold text-heading font-mono">{progressPercentage}%</span>
                                    </div>
                                    <div className="w-full h-2 bg-neutral-100 rounded-full overflow-hidden relative">
                                        <div
                                            className="h-full bg-linear-to-r from-primary via-indigo-600 to-primary transition-all duration-700 ease-out rounded-full relative overflow-hidden"
                                            style={{ width: `${progressPercentage}%` }}
                                        >
                                            <div className="absolute inset-0 bg-linear-to-r from-transparent via-white/35 to-transparent animate-pulse" />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Acciones al Completar */}
                        {job.estado === 'COMPLETADO' && (
                            <div className="pt-2.5 mt-2 border-t border-border/40 flex items-center justify-end">
                                <button
                                    type="button"
                                    onClick={() => handleNavigate(job)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-primary hover:bg-primary/90 text-white shadow-xs hover:shadow-sm cursor-pointer transition-all hover:scale-102 active:scale-98"
                                >
                                    <span>Ver y Editar</span>
                                    <ArrowRightIcon size={13} />
                                </button>
                            </div>
                        )}
                    </div>
                );
            })}
        </aside>
    );
};
