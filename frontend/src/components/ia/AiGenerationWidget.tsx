import React, { useState, useEffect } from 'react';
import { navigate } from 'astro:transitions/client';
import { useStore } from '@nanostores/react';
import { formatTipoEvaluacion } from '@core/utils/formatters';
import {
    $activeAiGenerations,
    dismissAiGeneration,
    type AiGenerationJob,
} from '@core/stores/aiGenerationStore';
import { $userProfile, $authStatus } from '@core/stores/authStore';
import { AiGenerationManager } from '@services/ai/AiGenerationManager';
import {
    SparklesIcon,
    CircleCheckIcon,
    AlertCircleIcon,
    XIcon,
    ArrowRightIcon,
    RotateCwIcon,
} from '@components/icons/react/Icons';

interface AiGenerationWidgetProps {
    currentPath?: string;
}

export const AiGenerationWidget: React.FC<AiGenerationWidgetProps> = ({ currentPath: propPath }) => {
    const jobs = useStore($activeAiGenerations);
    const user = useStore($userProfile);
    const authStatus = useStore($authStatus);
    const [cancelingId, setCancelingId] = useState<string | null>(null);
    const [currentPath, setCurrentPath] = useState<string>(() =>
        propPath || (typeof window !== 'undefined' ? window.location.pathname : '')
    );

    useEffect(() => {
        if (propPath) {
            setCurrentPath(propPath);
            return;
        }
        if (typeof window === 'undefined') return;
        const updatePath = () => {
            setCurrentPath(window.location.pathname);
        };
        document.addEventListener('astro:page-load', updatePath);
        window.addEventListener('popstate', updatePath);
        return () => {
            document.removeEventListener('astro:page-load', updatePath);
            window.removeEventListener('popstate', updatePath);
        };
    }, [propPath]);

    // 1. Restricción de ruta: visible exclusivamente en rutas docentes
    if (!currentPath.startsWith('/docente')) return null;

    // 2. Restricción de rol y sesión: usuario debe estar autenticado con rol DOCENTE
    if (authStatus !== 'AUTHENTICATED' || user?.rol !== 'DOCENTE') return null;

    // 3. Filtrado por pertenencia de usuario (evitar exposición de trabajos de otros docentes)
    const visibleJobs = (jobs || []).filter((job) => {
        if (job.userId) {
            return job.userId === user?.id;
        }
        return true;
    });

    if (visibleJobs.length === 0) return null;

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

    const handleCancel = async (jobId: string) => {
        setCancelingId(jobId);
        try {
            await AiGenerationManager.cancelGeneration(jobId);
        } finally {
            setCancelingId(null);
        }
    };

    const handleRetry = (jobId: string) => {
        AiGenerationManager.retryGeneration(jobId);
    };

    return (
        <aside
            aria-live="polite"
            aria-label="Progreso de generación con IA"
            className="fixed z-50 pointer-events-none inset-x-4 bottom-4 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-96 flex flex-col-reverse gap-3"
        >
            {visibleJobs.map((job) => {
                const rawPercentage = job.estado === 'COMPLETADO'
                    ? 100
                    : job.porcentaje !== undefined
                    ? job.porcentaje
                    : Math.round((job.pasoActual / job.totalPasos) * 100);
                const progressPercentage = Math.min(100, Math.max(0, rawPercentage));

                return (
                    <div
                        key={job.id}
                        className={`pointer-events-auto rounded-2xl border p-4 shadow-xl backdrop-blur-md bg-surface/95 transition-all duration-300 animate-in slide-in-from-bottom-5 fade-in ${
                            job.estado === 'COMPLETADO'
                                ? 'border-success-border shadow-success/10'
                                : job.estado === 'ERROR'
                                ? 'border-error-border shadow-error/10'
                                : job.estado === 'CANCELADO'
                                ? 'border-border/70 shadow-xs'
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
                                    <div className="w-6 h-6 rounded-full bg-success-bg text-success flex items-center justify-center shrink-0">
                                        <CircleCheckIcon size={15} />
                                    </div>
                                )}
                                {job.estado === 'ERROR' && (
                                    <div className="w-6 h-6 rounded-full bg-error-bg text-error flex items-center justify-center shrink-0">
                                        <AlertCircleIcon size={15} />
                                    </div>
                                )}
                                {job.estado === 'CANCELADO' && (
                                    <div className="w-6 h-6 rounded-full bg-neutral/10 text-neutral flex items-center justify-center shrink-0">
                                        <XIcon size={14} />
                                    </div>
                                )}

                                <span className="text-xs font-bold text-heading truncate">
                                    {job.estado === 'GENERANDO' && 'Generando con IA'}
                                    {job.estado === 'COMPLETADO' && '¡Documento Listo!'}
                                    {job.estado === 'ERROR' && 'Error de Generación'}
                                    {job.estado === 'CANCELADO' && 'Generación Cancelada'}
                                </span>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                                {job.estado === 'GENERANDO' && (
                                    <span className="font-mono text-micro font-semibold text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-full">
                                        {formatSeconds(job.segundos)}
                                    </span>
                                )}

                                <button
                                    type="button"
                                    onClick={() => dismissAiGeneration(job.id)}
                                    className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg text-neutral hover:text-heading hover:bg-tertiary transition-colors cursor-pointer shrink-0"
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
                                    <span className="text-badge font-semibold px-2 py-0.5 rounded-md bg-tertiary text-neutral shrink-0 border border-border/60 uppercase tracking-wider">
                                        {formatTipoEvaluacion(job.tipoEspecifico)}
                                    </span>
                                )}
                                <h4 className="text-xs font-semibold text-heading truncate" title={job.tituloDocumento}>
                                    {job.tituloDocumento}
                                </h4>
                            </div>

                            <p className="text-micro text-neutral mt-1.5 leading-snug transition-all duration-300 min-h-[2.25rem] flex items-center">
                                {job.estado === 'ERROR'
                                    ? job.errorMensaje
                                    : job.estado === 'CANCELADO'
                                    ? 'Generación cancelada por el usuario.'
                                    : job.descripcionPaso}
                            </p>

                            {/* Barra de Progreso Dinámica */}
                            {job.estado === 'GENERANDO' && (
                                <div className="mt-3 space-y-1.5">
                                    <div className="flex items-center justify-between text-micro text-neutral">
                                        <span className="font-medium text-primary">
                                            Paso {job.pasoActual} de {job.totalPasos}
                                        </span>
                                        <span className="font-semibold text-heading font-mono">{progressPercentage}%</span>
                                    </div>
                                    <div className="w-full h-2 bg-tertiary rounded-full overflow-hidden relative">
                                        <div
                                            className="h-full bg-primary transition-all duration-700 ease-out rounded-full relative overflow-hidden"
                                            style={{ width: `${progressPercentage}%` }}
                                        >
                                            <div className="absolute inset-0 bg-linear-to-r from-transparent via-white/35 to-transparent animate-pulse" />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Acciones al Generar: Cancelación */}
                        {job.estado === 'GENERANDO' && (
                            <div className="pt-2 mt-2 border-t border-border/40 flex items-center justify-between">
                                <span className="text-micro text-neutral">En proceso...</span>
                                <button
                                    type="button"
                                    onClick={() => handleCancel(job.id)}
                                    disabled={cancelingId === job.id}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-micro font-semibold text-error hover:bg-error-bg border border-error-border/40 hover:border-error-border transition-colors cursor-pointer disabled:opacity-50"
                                    title="Cancelar este proceso de generación"
                                >
                                    <XIcon size={12} />
                                    <span>{cancelingId === job.id ? 'Cancelando...' : 'Cancelar'}</span>
                                </button>
                            </div>
                        )}

                        {/* Acciones al Completar */}
                        {job.estado === 'COMPLETADO' && (
                            <div className="pt-2.5 mt-2 border-t border-border/40 flex items-center justify-end">
                                <button
                                    type="button"
                                    onClick={() => handleNavigate(job)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-primary hover:bg-primary-hover text-white shadow-xs hover:shadow-sm cursor-pointer transition-all hover:scale-102 active:scale-98"
                                >
                                    <span>Ver y Editar</span>
                                    <ArrowRightIcon size={13} />
                                </button>
                            </div>
                        )}

                        {/* Acciones ante Error: Volver a intentar */}
                        {job.estado === 'ERROR' && (
                            <div className="pt-2.5 mt-2 border-t border-border/40 flex items-center justify-between gap-2">
                                <button
                                    type="button"
                                    onClick={() => dismissAiGeneration(job.id)}
                                    className="px-3 py-1.5 rounded-xl text-xs font-semibold text-neutral hover:text-heading hover:bg-tertiary transition-colors cursor-pointer"
                                >
                                    Descartar
                                </button>
                                {job.retryPayload && (
                                    <button
                                        type="button"
                                        onClick={() => handleRetry(job.id)}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-primary hover:bg-primary-hover text-white shadow-xs hover:shadow-sm cursor-pointer transition-all hover:scale-102 active:scale-98"
                                        title="Volver a intentar con la misma configuración y prompt"
                                    >
                                        <RotateCwIcon size={13} />
                                        <span>Volver a intentar</span>
                                    </button>
                                )}
                            </div>
                        )}

                        {/* Acciones ante Cancelación */}
                        {job.estado === 'CANCELADO' && (
                            <div className="pt-2 mt-2 border-t border-border/40 flex items-center justify-end">
                                <button
                                    type="button"
                                    onClick={() => dismissAiGeneration(job.id)}
                                    className="px-3 py-1 rounded-lg text-micro font-semibold text-neutral hover:text-heading hover:bg-tertiary transition-colors cursor-pointer"
                                >
                                    Cerrar
                                </button>
                            </div>
                        )}
                    </div>
                );
            })}
        </aside>
    );
};
