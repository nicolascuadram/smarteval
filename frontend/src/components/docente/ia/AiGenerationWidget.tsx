import React from 'react';
import { navigate } from 'astro:transitions/client';
import { useStore } from '@nanostores/react';
import {
    $activeAiGenerations,
    dismissAiGeneration,
    type AiGenerationJob,
} from '../../../stores/aiGenerationStore';
import {
    SparklesIcon,
    CircleCheckIcon,
    AlertCircleIcon,
    XIcon,
    ArrowRightIcon,
} from '../../icons/react/Icons';

export const AiGenerationWidget: React.FC = () => {
    const jobs = useStore($activeAiGenerations);

    if (!jobs || jobs.length === 0) return null;

    const formatSeconds = (sec: number) => {
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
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
                const progressPercentage = job.estado === 'COMPLETADO'
                    ? 100
                    : Math.round((job.pasoActual / job.totalPasos) * 100);

                return (
                    <div
                        key={job.id}
                        className={`pointer-events-auto rounded-2xl border p-4 shadow-xl backdrop-blur-md bg-white/95 transition-all duration-300 animate-in slide-in-from-bottom-5 fade-in ${
                            job.estado === 'COMPLETADO'
                                ? 'border-emerald-500/40 shadow-emerald-500/10'
                                : job.estado === 'ERROR'
                                ? 'border-red-500/40 shadow-red-500/10'
                                : 'border-primary/30 shadow-primary/10'
                        }`}
                    >
                        {/* Header de la Tarjeta */}
                        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border/40">
                            <div className="flex items-center gap-2">
                                {job.estado === 'GENERANDO' && (
                                    <div className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center animate-pulse">
                                        <SparklesIcon size={14} />
                                    </div>
                                )}
                                {job.estado === 'COMPLETADO' && (
                                    <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                                        <CircleCheckIcon size={15} />
                                    </div>
                                )}
                                {job.estado === 'ERROR' && (
                                    <div className="w-6 h-6 rounded-full bg-red-100 text-red-600 flex items-center justify-center">
                                        <AlertCircleIcon size={15} />
                                    </div>
                                )}

                                <span className="text-xs font-bold text-heading">
                                    {job.estado === 'GENERANDO' && 'Generando con Asistente IA'}
                                    {job.estado === 'COMPLETADO' && '¡Documento Listo!'}
                                    {job.estado === 'ERROR' && 'Error de Generación'}
                                </span>
                            </div>

                            <div className="flex items-center gap-2">
                                {job.estado === 'GENERANDO' && (
                                    <span className="font-mono text-[11px] font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                                        {formatSeconds(job.segundos)}
                                    </span>
                                )}

                                <button
                                    type="button"
                                    onClick={() => dismissAiGeneration(job.id)}
                                    className="p-1 rounded-lg text-neutral hover:text-heading hover:bg-black/5 transition-colors cursor-pointer"
                                    title="Cerrar notificación"
                                    aria-label="Cerrar notificación"
                                >
                                    <XIcon size={14} />
                                </button>
                            </div>
                        </div>

                        {/* Cuerpo Informativo */}
                        <div className="pt-3 pb-1">
                            <h4 className="text-xs font-semibold text-heading truncate">
                                {job.tituloDocumento}
                            </h4>

                            <p className="text-[11px] text-neutral mt-1 leading-snug">
                                {job.estado === 'ERROR' ? job.errorMensaje : job.descripcionPaso}
                            </p>

                            {/* Barra de Progreso Dinámica */}
                            {job.estado === 'GENERANDO' && (
                                <div className="mt-3 space-y-1.5">
                                    <div className="flex items-center justify-between text-[10px] text-neutral">
                                        <span className="font-medium text-primary">
                                            Paso {job.pasoActual} de {job.totalPasos}
                                        </span>
                                        <span>{progressPercentage}%</span>
                                    </div>
                                    <div className="w-full h-1.5 bg-neutral-100 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-linear-to-r from-primary to-indigo-600 transition-all duration-500 rounded-full"
                                            style={{ width: `${progressPercentage}%` }}
                                        />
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
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary/90 text-white shadow-2xs cursor-pointer transition-colors"
                                >
                                    <span>Ver y Editar</span>
                                    <ArrowRightIcon size={12} />
                                </button>
                            </div>
                        )}
                    </div>
                );
            })}
        </aside>
    );
};
