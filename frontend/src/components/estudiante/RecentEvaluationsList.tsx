import React, { useEffect, useState } from 'react';
import { StudentService } from '../../services/StudentService';
import { useAuth } from '../../hooks/useAuth';
import type { RecentEvaluationItem } from '../../types/database.types';
import {
    ScanQrCodeIcon,
    Link2Icon,
    ArrowRightIcon,
    ClockIcon,
    BookOpenIcon,
    CircleCheckIcon,
    AlertCircleIcon,
} from '../icons/react/Icons';

function formatRelativeTime(dateString: string): string {
    if (!dateString) return '';
    try {
        const date = new Date(dateString);
        const now = new Date();
        const diffSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

        if (diffSeconds < 60) return 'Hace un momento';
        const diffMinutes = Math.floor(diffSeconds / 60);
        if (diffMinutes < 60) return `Hace ${diffMinutes} min`;
        const diffHours = Math.floor(diffMinutes / 60);
        if (diffHours < 24) return `Hace ${diffHours} h`;
        const diffDays = Math.floor(diffHours / 24);
        if (diffDays === 1) return 'Ayer';
        if (diffDays < 7) return `Hace ${diffDays} días`;

        return date.toLocaleDateString('es-CL', {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
        });
    } catch {
        return '';
    }
}

export const RecentEvaluationsList: React.FC = () => {
    const { user, loading: authLoading } = useAuth();
    const [recentItems, setRecentItems] = useState<RecentEvaluationItem[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (authLoading) return;
        if (!user?.id) {
            setLoading(false);
            return;
        }

        let isMounted = true;
        StudentService.getRecentEvaluations(user.id, 6)
            .then((data) => {
                if (isMounted) setRecentItems(data);
            })
            .catch((err) => {
                console.error('[RecentEvaluationsList] Error cargando evaluaciones recientes:', err);
            })
            .finally(() => {
                if (isMounted) setLoading(false);
            });

        return () => {
            isMounted = false;
        };
    }, [authLoading, user?.id]);

    // Estado de Carga (Skeletons)
    if (loading) {
        return (
            <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5 mb-1">
                    <div className="h-7 w-44 bg-gray-200 rounded-md animate-pulse" />
                    <div className="h-4 w-72 bg-gray-100 rounded-md animate-pulse" />
                </div>
                {[1, 2, 3].map((i) => (
                    <div
                        key={i}
                        className="bg-white border border-border rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col gap-2.5 animate-pulse w-full"
                    >
                        <div className="flex items-center justify-between">
                            <div className="h-4 w-24 bg-gray-200 rounded" />
                            <div className="h-4 w-16 bg-gray-100 rounded-full" />
                        </div>
                        <div className="h-5 w-3/4 bg-gray-200 rounded" />
                        <div className="flex items-center justify-between pt-2 border-t border-border/50">
                            <div className="h-3 w-32 bg-gray-100 rounded" />
                            <div className="h-7 w-24 bg-gray-200 rounded-lg" />
                        </div>
                    </div>
                ))}
            </div>
        );
    }

    // Estado Vacío (Sin historial previo)
    if (recentItems.length === 0) {
        return (
            <div className="bg-white border border-dashed border-border rounded-2xl p-6 sm:p-8 text-center flex flex-col items-center justify-center gap-4 shadow-2xs">
                <div className="w-14 h-14 rounded-2xl bg-secondary/50 text-primary flex items-center justify-center">
                    <ScanQrCodeIcon size={28} />
                </div>
                <div className="max-w-xs flex flex-col gap-1">
                    <h3 className="text-base font-bold text-heading">
                        Sin evaluaciones recientes
                    </h3>
                    <p className="text-xs text-neutral leading-relaxed">
                        Aún no has accedido a ninguna evaluación. Escanea el código QR proyectado en clase para abrir tu material al instante.
                    </p>
                </div>
                <a
                    href="/escaner"
                    className="btn btn-primary btn-sm flex items-center gap-2 px-4 py-2 mt-1 shadow-xs"
                >
                    <ScanQrCodeIcon size={16} />
                    <span>Escanear Código QR</span>
                </a>
            </div>
        );
    }

    return (
        <section className="flex flex-col gap-5">
            {/* Cabecera estilizada al igual que en Cursos y Avisos */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-col">
                    <div className="flex items-center gap-2.5">
                        <h1 className="text-xl sm:text-2xl font-black tracking-tight text-heading">
                            Acceso Rápido
                        </h1>
                        <span className="bg-primary/10 text-primary border border-primary/20 text-xs font-bold px-2 py-0.5 rounded-full">
                            {recentItems.length}
                        </span>
                    </div>
                    <p className="text-xs sm:text-sm text-neutral mt-0.5">
                        Evaluaciones e instrumentos a los que has accedido recientemente.
                    </p>
                </div>

                <span className="text-xs text-neutral font-medium self-start sm:self-auto">
                    Últimas visitadas
                </span>
            </div>

            {/* Listado de evaluaciones a todo el ancho */}
            <div className="flex flex-col gap-3 w-full">
                {recentItems.map((item) => {
                    const evalObj = item.evaluacion;
                    const curso = (evalObj as any)?.curso;
                    const evalSlug = evalObj.slug_url || evalObj.id;
                    const targetUrl = `/e/${evalSlug}`;

                    // Determinación del estado visual
                    const isActiva = evalObj.estado === 'ACTIVA';
                    const isProgramada = evalObj.estado === 'PROGRAMADA';

                    return (
                        <article
                            key={evalObj.id}
                            className="bg-white border border-border hover:border-primary/40 rounded-2xl p-4 sm:p-5 shadow-2xs hover:shadow-xs transition-all flex flex-col gap-3 group w-full"
                        >
                            {/* Fila Superior: Código de Asignatura y Estado */}
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 truncate">
                                    <span className="bg-secondary/60 text-primary text-[11px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider shrink-0">
                                        {curso?.codigo || 'CURSO'}
                                    </span>
                                    <span className="text-xs text-neutral font-medium truncate">
                                        {curso?.nombre || 'Asignatura'}
                                    </span>
                                </div>

                                <div className="shrink-0">
                                    {isActiva ? (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                            <CircleCheckIcon size={11} className="stroke-[2.5]" />
                                            Activa
                                        </span>
                                    ) : isProgramada ? (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                            <AlertCircleIcon size={11} className="stroke-[2.5]" />
                                            Programada
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 text-gray-600 border border-gray-200">
                                            Finalizada
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Título de la Evaluación */}
                            <h3 className="text-sm sm:text-base font-bold text-heading group-hover:text-primary transition-colors line-clamp-1">
                                <a href={targetUrl} className="hover:underline focus:outline-none">
                                    {evalObj.titulo}
                                </a>
                            </h3>

                            {/* Fila Inferior: Metadata de Acceso y Botón de 1 Toque */}
                            <div className="flex items-center justify-between pt-2 border-t border-border/50 text-[11px] text-neutral">
                                <div className="flex items-center gap-2">
                                    {item.tipo_acceso === 'QR_SCAN' ? (
                                        <span className="inline-flex items-center gap-1 text-primary font-medium">
                                            <ScanQrCodeIcon size={13} />
                                            <span>Vía QR</span>
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1 text-neutral">
                                            <Link2Icon size={13} />
                                            <span>Enlace</span>
                                        </span>
                                    )}
                                    <span className="text-placeholder">•</span>
                                    <span className="flex items-center gap-1 text-neutral">
                                        <ClockIcon size={12} className="text-placeholder" />
                                        <span>{formatRelativeTime(item.ultimo_acceso)}</span>
                                    </span>
                                </div>

                                <a
                                    href={targetUrl}
                                    className="btn btn-sm btn-primary py-1 px-3 rounded-xl flex items-center gap-1.5 text-xs font-semibold shrink-0 group-hover:shadow-xs transition-transform active:scale-95"
                                >
                                    <span>Abrir</span>
                                    <ArrowRightIcon size={13} />
                                </a>
                            </div>
                        </article>
                    );
                })}
            </div>
        </section>
    );
};
