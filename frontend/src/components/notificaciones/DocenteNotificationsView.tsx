import React, { useEffect, useState } from 'react';
import { NotificationService } from '@services/NotificationService';
import { useAuth } from '@core/hooks/useAuth';
import { usePagination } from '@core/hooks/usePagination';
import { ListPagination } from '@components/ui';
import { NotificationRealtimeClient } from '@services/NotificationRealtimeClient';
import type { Notificacion } from '@core/types/database.types';
import {
    BellIcon,
    CircleCheckIcon,
    ClockIcon,
    ArrowRightIcon,
    CheckIcon,
    SparklesIcon,
    AlertCircleIcon,
    ShieldCheckIcon,
    FileTextIcon,
    TrashIcon,
} from '@components/icons/react/Icons';
import {
    markNotificationReadBeforeNavigate,
    resolveNotificationCtaLabel,
    resolveNotificationDestination,
} from './notificationHelpers';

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

export const DocenteNotificationsView: React.FC = () => {
    const { user, loading: authLoading } = useAuth();
    const [notifications, setNotifications] = useState<Notificacion[]>([]);
    const [filter, setFilter] = useState<'TODAS' | 'NO_LEIDAS'>('TODAS');
    const [loading, setLoading] = useState(true);
    const [markingAll, setMarkingAll] = useState(false);
    const [busyIds, setBusyIds] = useState<Set<string>>(new Set());

    const setCardBusy = (id: string, busy: boolean) => {
        setBusyIds((prev) => {
            const next = new Set(prev);
            if (busy) next.add(id);
            else next.delete(id);
            return next;
        });
    };

    const fetchNotifications = async () => {
        if (!user?.id) return;
        try {
            const data = await NotificationService.getNotifications(user.id);
            setNotifications(data);
        } catch (err) {
            console.error('[DocenteNotificationsView] Error al cargar notificaciones:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (authLoading) return;
        if (!user?.id) {
            setLoading(false);
            return;
        }

        fetchNotifications();

        const unsubscribe = NotificationRealtimeClient.subscribe({
            userId: user.id,
            onInsert: (newNotif) => {
                setNotifications((prev) => [newNotif, ...prev.filter((n) => n.id !== newNotif.id)]);
            },
            onUpdate: () => fetchNotifications(),
            onDelete: () => fetchNotifications(),
        });

        return () => {
            unsubscribe();
        };
    }, [authLoading, user?.id]);

    const handleMarkAllAsRead = async () => {
        if (!user?.id || markingAll) return;
        setMarkingAll(true);
        try {
            await NotificationService.markAllAsRead(user.id);
            setNotifications((prev) =>
                prev.map((n) => ({ ...n, leido: true }))
            );
            window.dispatchEvent(new CustomEvent('notifications-updated'));
        } catch (err) {
            console.error('[DocenteNotificationsView] Error al marcar todas como leídas:', err);
        } finally {
            setMarkingAll(false);
        }
    };

    const handleNotificationClick = async (notif: Notificacion) => {
        if (!notif.leido) {
            setNotifications((prev) =>
                prev.map((n) => (n.id === notif.id ? { ...n, leido: true } : n))
            );
            window.dispatchEvent(new CustomEvent('notifications-updated'));
            await markNotificationReadBeforeNavigate(notif.id);
        }

        const destination = resolveNotificationDestination(notif, 'DOCENTE');
        window.location.href = destination;
    };

    const handleMarkAsRead = async (e: React.MouseEvent, notif: Notificacion) => {
        e.stopPropagation();
        if (notif.leido || busyIds.has(notif.id)) return;

        setCardBusy(notif.id, true);
        try {
            await NotificationService.markAsRead(notif.id);
            setNotifications((prev) =>
                prev.map((n) => (n.id === notif.id ? { ...n, leido: true } : n))
            );
            window.dispatchEvent(new CustomEvent('notifications-updated'));
        } catch (err) {
            console.warn('[DocenteNotificationsView] Error marcando notificación como leída:', err);
        } finally {
            setCardBusy(notif.id, false);
        }
    };

    const handleDeleteNotification = async (e: React.MouseEvent, notif: Notificacion) => {
        e.stopPropagation();
        if (busyIds.has(notif.id)) return;

        setCardBusy(notif.id, true);
        try {
            await NotificationService.deleteNotification(notif.id);
            setNotifications((prev) => prev.filter((n) => n.id !== notif.id));
            window.dispatchEvent(new CustomEvent('notifications-updated'));
        } catch (err) {
            console.warn('[DocenteNotificationsView] Error eliminando notificación:', err);
        } finally {
            setCardBusy(notif.id, false);
        }
    };

    const unreadCount = notifications.filter((n) => !n.leido).length;
    const displayedNotifications =
        filter === 'NO_LEIDAS'
            ? notifications.filter((n) => !n.leido)
            : notifications;
    const pagination = usePagination(displayedNotifications, 8, [filter]);

    const renderEventIcon = (tipoEvento: string) => {
        switch (tipoEvento) {
            case 'IA_GENERACION_COMPLETA':
                return (
                    <div className="w-10 h-10 rounded-2xl bg-secondary text-primary flex items-center justify-center shrink-0 shadow-xs">
                        <SparklesIcon size={20} />
                    </div>
                );
            case 'IA_GENERACION_ERROR':
                return (
                    <div className="w-10 h-10 rounded-2xl bg-error-bg text-error flex items-center justify-center shrink-0 shadow-xs">
                        <AlertCircleIcon size={20} />
                    </div>
                );
            case 'GESTOR_ASIGNADO':
                return (
                    <div className="w-10 h-10 rounded-2xl bg-secondary/60 text-primary flex items-center justify-center shrink-0 shadow-xs">
                        <ShieldCheckIcon size={20} />
                    </div>
                );
            case 'PAUTA_PUBLICADA':
            case 'MATERIAL_PUBLICADO':
                return (
                    <div className="w-10 h-10 rounded-2xl bg-success-bg text-success flex items-center justify-center shrink-0 shadow-xs">
                        <FileTextIcon size={20} />
                    </div>
                );
            default:
                return (
                    <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0 shadow-xs">
                        <BellIcon size={20} />
                    </div>
                );
        }
    };

    const renderEventBadge = (tipoEvento: string) => {
        switch (tipoEvento) {
            case 'IA_GENERACION_COMPLETA':
                return (
                    <span className="text-badge font-bold px-2 py-0.5 rounded-md bg-secondary/70 text-primary border border-secondary uppercase">
                        Generación IA
                    </span>
                );
            case 'IA_GENERACION_ERROR':
                return (
                    <span className="text-badge font-bold px-2 py-0.5 rounded-md bg-error-bg text-error border border-error-border uppercase">
                        Fallo IA
                    </span>
                );
            case 'GESTOR_ASIGNADO':
                return (
                    <span className="text-badge font-bold px-2 py-0.5 rounded-md bg-tertiary text-heading border border-border uppercase">
                        Asignación
                    </span>
                );
            case 'PAUTA_PUBLICADA':
                return (
                    <span className="text-badge font-bold px-2 py-0.5 rounded-md bg-success-bg text-success border border-success-border uppercase">
                        Pauta
                    </span>
                );
            case 'MATERIAL_PUBLICADO':
                return (
                    <span className="text-badge font-bold px-2 py-0.5 rounded-md bg-warning-bg text-warning border border-warning-border uppercase">
                        Material
                    </span>
                );
            default:
                return null;
        }
    };

    if (loading) {
        return (
            <div className="w-full flex flex-col gap-4">
                <div className="h-8 w-56 bg-border/60 rounded-xl animate-pulse" />
                <div className="flex gap-2">
                    <div className="h-9 w-24 bg-border/60 rounded-xl animate-pulse" />
                    <div className="h-9 w-28 bg-border/60 rounded-xl animate-pulse" />
                </div>
                <div className="flex flex-col gap-3 mt-2">
                    {[1, 2, 3, 4].map((i) => (
                        <div
                            key={i}
                            className="bg-surface border border-border rounded-2xl p-4 shadow-2xs flex flex-col gap-2.5 animate-pulse"
                        >
                            <div className="h-5 w-3/4 bg-border/60 rounded" />
                            <div className="h-4 w-full bg-tertiary rounded" />
                            <div className="h-3 w-1/4 bg-tertiary rounded" />
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="w-full flex flex-col gap-6">
            {/* Cabecera y Acción Rápida */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-col">
                    <div className="flex items-center gap-2.5">
                        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-heading">
                            Centro de Notificaciones
                        </h1>
                        {unreadCount > 0 && (
                            <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-primary text-white shadow-xs tabular-nums">
                                {unreadCount} nueva{unreadCount > 1 ? 's' : ''}
                            </span>
                        )}
                    </div>
                    <p className="text-sm text-neutral mt-0.5">
                        Alertas en tiempo real sobre generaciones de IA, actividad en evaluaciones y cursos.
                    </p>
                </div>

                {unreadCount > 0 && (
                    <button
                        type="button"
                        onClick={handleMarkAllAsRead}
                        disabled={markingAll}
                        className="btn btn-secondary btn-sm flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-xl text-xs font-semibold shrink-0 cursor-pointer shadow-xs focus-visible:outline-2 focus-visible:outline-primary"
                    >
                        <CheckIcon size={14} />
                        <span>{markingAll ? 'Marcando...' : 'Marcar todas como leídas'}</span>
                    </button>
                )}
            </div>

            {/* Pestañas de Filtro */}
            <div className="flex items-center gap-1.5 p-1 bg-tertiary/70 rounded-2xl w-fit border border-border/60">
                <button
                    type="button"
                    onClick={() => setFilter('TODAS')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-primary ${filter === 'TODAS'
                        ? 'bg-surface text-heading shadow-xs'
                        : 'text-neutral hover:text-heading'
                        }`}
                >
                    Todas (<span className="tabular-nums">{notifications.length}</span>)
                </button>
                <button
                    type="button"
                    onClick={() => setFilter('NO_LEIDAS')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-primary ${filter === 'NO_LEIDAS'
                        ? 'bg-surface text-heading shadow-xs'
                        : 'text-neutral hover:text-heading'
                        }`}
                >
                    <span>No leídas</span>
                    {unreadCount > 0 && (
                        <span className="w-2 h-2 rounded-full bg-primary" />
                    )}
                </button>
            </div>

            {/* Listado de Notificaciones */}
            {displayedNotifications.length === 0 ? (
                <div className="bg-surface border border-border rounded-3xl p-10 sm:p-12 text-center flex flex-col items-center justify-center gap-3 shadow-2xs">
                    <div className="w-14 h-14 rounded-full bg-tertiary flex items-center justify-center text-placeholder">
                        <CircleCheckIcon size={28} />
                    </div>
                    <div className="flex flex-col gap-1 max-w-sm">
                        <p className="text-sm font-bold text-heading">
                            {filter === 'NO_LEIDAS'
                                ? 'Estás al día'
                                : 'No tienes notificaciones registradas'}
                        </p>
                        <p className="text-xs text-neutral">
                            {filter === 'NO_LEIDAS'
                                ? 'No tienes notificaciones pendientes por revisar.'
                                : 'Las alertas de IA, subida de pautas y asignaciones aparecerán aquí automáticamente.'}
                        </p>
                    </div>
                </div>
            ) : (
                <>
                    <div className="flex flex-col gap-3">
                        {pagination.paginatedItems.map((notif) => {
                            const isUnread = !notif.leido;

                            return (
                                <div
                                    key={notif.id}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => handleNotificationClick(notif)}
                                    onKeyDown={(e) => {
                                        if (e.target !== e.currentTarget) return;
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            handleNotificationClick(notif);
                                        }
                                    }}
                                    className={`group p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer flex items-start gap-4 shadow-2xs hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${isUnread
                                        ? 'bg-surface border-primary/30 ring-1 ring-primary/10 hover:border-primary/50'
                                        : 'bg-surface/90 border-border hover:border-border/80 hover:bg-tertiary/20'
                                        }`}
                                >
                                    {renderEventIcon(notif.tipo_evento)}

                                    <div className="flex flex-col gap-1 flex-1 min-w-0">
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h3 className="text-sm font-bold text-heading group-hover:text-primary transition-colors">
                                                    {notif.titulo}
                                                </h3>
                                                {renderEventBadge(notif.tipo_evento)}
                                            </div>

                                            <div className="flex items-center gap-1 text-micro text-placeholder shrink-0">
                                                <ClockIcon size={12} />
                                                <span>{formatRelativeTime(notif.created_at)}</span>
                                                {isUnread && (
                                                    <span className="w-2 h-2 rounded-full bg-primary ml-1 shrink-0" />
                                                )}
                                            </div>
                                        </div>

                                        <p className="text-xs text-neutral leading-relaxed line-clamp-2">
                                            {notif.mensaje}
                                        </p>

                                        <div className="flex items-center justify-between gap-2 pt-2 mt-1 border-t border-border/40 text-micro">
                                            <span className="text-primary font-semibold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                                                <span>{resolveNotificationCtaLabel(notif, 'DOCENTE')}</span>
                                                <ArrowRightIcon size={12} />
                                            </span>

                                            <div className="flex items-center gap-1.5 shrink-0">
                                                {isUnread ? (
                                                    <button
                                                        type="button"
                                                        disabled={busyIds.has(notif.id)}
                                                        onClick={(e) => handleMarkAsRead(e, notif)}
                                                        aria-label="Marcar como leída"
                                                        title="Marcar como leída"
                                                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-badge font-semibold text-primary hover:bg-secondary/60 transition-colors cursor-pointer disabled:opacity-50"
                                                    >
                                                        <CheckIcon size={12} />
                                                        <span>Marcar leída</span>
                                                    </button>
                                                ) : (
                                                    <span className="text-placeholder flex items-center gap-1 text-badge px-1.5 py-0.5">
                                                        <CircleCheckIcon size={12} />
                                                        <span>Leída</span>
                                                    </span>
                                                )}

                                                <button
                                                    type="button"
                                                    disabled={busyIds.has(notif.id)}
                                                    onClick={(e) => handleDeleteNotification(e, notif)}
                                                    aria-label="Eliminar notificación"
                                                    title="Eliminar notificación"
                                                    className="p-1.5 rounded-lg text-placeholder hover:text-error hover:bg-error-bg/60 transition-colors cursor-pointer disabled:opacity-50"
                                                >
                                                    <TrashIcon size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    <ListPagination
                        currentPage={pagination.currentPage}
                        totalPages={pagination.totalPages}
                        startIndex={pagination.startIndex}
                        endIndex={pagination.endIndex}
                        totalItems={pagination.totalItems}
                        hasPrevPage={pagination.hasPrevPage}
                        hasNextPage={pagination.hasNextPage}
                        onPrevPage={pagination.prevPage}
                        onNextPage={pagination.nextPage}
                        label="notificaciones"
                    />
                </>
            )}
        </div>
    );
};
