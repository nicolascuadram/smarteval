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

export const StudentNotificationsView: React.FC = () => {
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
            console.error('[StudentNotificationsView] Error cargando notificaciones:', err);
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
            console.error('Error al marcar todas como leídas:', err);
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

        const destination = resolveNotificationDestination(notif, 'ESTUDIANTE');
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
            console.warn('Error marcando notificación como leída:', err);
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
            console.warn('Error eliminando notificación:', err);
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

    if (loading) {
        return (
            <div className="flex flex-col gap-4">
                <div className="h-8 w-48 bg-secondary/60 rounded-lg animate-pulse" />
                <div className="flex gap-2">
                    <div className="h-9 w-24 bg-secondary/60 rounded-xl animate-pulse" />
                    <div className="h-9 w-28 bg-secondary/60 rounded-xl animate-pulse" />
                </div>
                <div className="flex flex-col gap-3 mt-2">
                    {[1, 2, 3, 4].map((i) => (
                        <div
                            key={i}
                            className="bg-surface border border-border rounded-2xl p-4 shadow-2xs flex flex-col gap-2.5 animate-pulse"
                        >
                            <div className="h-5 w-3/4 bg-secondary/60 rounded" />
                            <div className="h-4 w-full bg-tertiary rounded" />
                            <div className="h-3 w-1/4 bg-tertiary rounded" />
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-5">
            {/* Cabecera y Acción Rápida */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                        <h1 className="text-xl sm:text-2xl font-black tracking-tight text-heading">
                            Avisos y Novedades
                        </h1>
                        {unreadCount > 0 && (
                            <span className="bg-error text-white text-xs font-bold px-2 py-0.5 rounded-full">
                                {unreadCount} nueva(s)
                            </span>
                        )}
                    </div>
                    <p className="text-xs sm:text-sm text-neutral">
                        Alertas académicas sobre liberación de pautas y nuevo material.
                    </p>
                </div>

                {unreadCount > 0 && (
                    <button
                        type="button"
                        onClick={handleMarkAllAsRead}
                        disabled={markingAll}
                        className="btn btn-secondary btn-sm self-start sm:self-auto flex items-center gap-1.5 py-1.5 px-3 text-xs font-semibold rounded-xl"
                    >
                        <CheckIcon size={14} />
                        <span>{markingAll ? 'Marcando...' : 'Marcar todas como leídas'}</span>
                    </button>
                )}
            </div>

            {/* Selector de Filtros Táctiles */}
            <div className="flex items-center gap-1.5 border-b border-border pb-2">
                <button
                    type="button"
                    onClick={() => setFilter('TODAS')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                        filter === 'TODAS'
                            ? 'bg-primary text-white shadow-2xs'
                            : 'text-neutral hover:text-heading hover:bg-tertiary'
                    }`}
                >
                    <span>Todas</span>
                    <span className={`text-badge px-1.5 py-0.2 rounded-full ${filter === 'TODAS' ? 'bg-white/20' : 'bg-tertiary'}`}>
                        {notifications.length}
                    </span>
                </button>

                <button
                    type="button"
                    onClick={() => setFilter('NO_LEIDAS')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                        filter === 'NO_LEIDAS'
                            ? 'bg-primary text-white shadow-2xs'
                            : 'text-neutral hover:text-heading hover:bg-tertiary'
                    }`}
                >
                    <span>No leídas</span>
                    {unreadCount > 0 && (
                        <span className={`text-badge px-1.5 py-0.2 rounded-full ${filter === 'NO_LEIDAS' ? 'bg-white/20' : 'bg-error text-white font-bold'}`}>
                            {unreadCount}
                        </span>
                    )}
                </button>
            </div>

            {/* Lista de Alertas o Estado Vacío */}
            {displayedNotifications.length === 0 ? (
                <div className="bg-surface border border-dashed border-border rounded-2xl p-8 text-center flex flex-col items-center justify-center gap-3 my-4 shadow-2xs">
                    <div className="w-14 h-14 rounded-2xl bg-secondary/50 text-primary flex items-center justify-center">
                        <BellIcon size={26} />
                    </div>
                    <div className="max-w-xs flex flex-col gap-1">
                        <h3 className="text-base font-bold text-heading">
                            {filter === 'NO_LEIDAS' ? 'No tienes avisos pendientes' : 'Sin notificaciones'}
                        </h3>
                        <p className="text-xs text-neutral leading-relaxed">
                            {filter === 'NO_LEIDAS'
                                ? 'Estás al día con todo el material académico y publicaciones.'
                                : 'Aquí aparecerán los avisos cuando tus docentes liberen pautas o instrumentos.'}
                        </p>
                    </div>
                </div>
            ) : (
                <>
                    <div className="flex flex-col gap-2.5">
                        {pagination.paginatedItems.map((notif) => {
                            const curso = (notif.evaluacion as any)?.curso || (notif as any)?.curso;
                            const isUnread = !notif.leido;

                            return (
                                <article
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
                                    className={`rounded-2xl p-4 shadow-2xs transition-all cursor-pointer flex flex-col gap-2 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                                        isUnread
                                            ? 'bg-surface border-2 border-primary/40 ring-1 ring-primary/20 hover:border-primary shadow-xs'
                                            : 'bg-surface/80 border border-border hover:border-primary/30 opacity-90'
                                    }`}
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            {isUnread && (
                                                <span className="w-2 h-2 rounded-full bg-primary shrink-0 animate-pulse" />
                                            )}
                                            {curso?.codigo && (
                                                <span className="bg-secondary/60 text-primary text-badge font-bold px-2 py-0.5 rounded-md uppercase tracking-wider shrink-0">
                                                    {curso.codigo}
                                                </span>
                                            )}
                                            <span className="text-xs text-neutral font-medium truncate">
                                                {notif.evaluacion?.titulo ||
                                                    curso?.nombre ||
                                                    (notif.tipo_evento === 'GESTOR_ASIGNADO' ? 'Equipo Docente' : 'Aviso')}
                                            </span>
                                        </div>

                                        <span className="text-micro text-placeholder flex items-center gap-1 shrink-0">
                                            <ClockIcon size={12} />
                                            <span>{formatRelativeTime(notif.created_at)}</span>
                                        </span>
                                    </div>

                                    <div className="flex flex-col gap-0.5">
                                        <h2 className="text-sm sm:text-base font-bold text-heading group-hover:text-primary transition-colors">
                                            {notif.titulo}
                                        </h2>
                                        <p className="text-xs text-neutral leading-relaxed">
                                            {notif.mensaje}
                                        </p>
                                    </div>

                                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/40 text-micro">
                                        <span className="text-primary font-semibold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                                            <span>{resolveNotificationCtaLabel(notif, 'ESTUDIANTE')}</span>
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
                                </article>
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
