import React, { useEffect, useState } from 'react';
import { NotificationService } from '../../../services/NotificationService';
import { useAuth } from '../../../hooks/useAuth';
import { NotificationRealtimeClient } from '../../../services/NotificationRealtimeClient';
import type { Notificacion } from '../../../types/database.types';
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
} from '../../icons/react/Icons';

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

    const handleNotificationClick = (notif: Notificacion) => {
        if (!notif.leido) {
            NotificationService.markAsRead(notif.id).catch((e) =>
                console.warn('Error marcando como leída:', e)
            );
            setNotifications((prev) =>
                prev.map((n) => (n.id === notif.id ? { ...n, leido: true } : n))
            );
            window.dispatchEvent(new CustomEvent('notifications-updated'));
        }

        const destination =
            notif.url_destino && notif.url_destino !== '/'
                ? notif.url_destino
                : '/docente/cursos';

        window.location.href = destination;
    };

    const unreadCount = notifications.filter((n) => !n.leido).length;
    const displayedNotifications =
        filter === 'NO_LEIDAS'
            ? notifications.filter((n) => !n.leido)
            : notifications;

    const renderEventIcon = (tipoEvento: string) => {
        switch (tipoEvento) {
            case 'IA_GENERACION_COMPLETA':
                return (
                    <div className="w-10 h-10 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 shadow-xs">
                        <SparklesIcon size={20} />
                    </div>
                );
            case 'IA_GENERACION_ERROR':
                return (
                    <div className="w-10 h-10 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center shrink-0 shadow-xs">
                        <AlertCircleIcon size={20} />
                    </div>
                );
            case 'GESTOR_ASIGNADO':
                return (
                    <div className="w-10 h-10 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 shadow-xs">
                        <ShieldCheckIcon size={20} />
                    </div>
                );
            case 'PAUTA_PUBLICADA':
            case 'MATERIAL_PUBLICADO':
                return (
                    <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 shadow-xs">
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
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase">
                        Generación IA
                    </span>
                );
            case 'IA_GENERACION_ERROR':
                return (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-red-50 text-red-700 border border-red-200 uppercase">
                        Fallo IA
                    </span>
                );
            case 'GESTOR_ASIGNADO':
                return (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 uppercase">
                        Asignación
                    </span>
                );
            case 'PAUTA_PUBLICADA':
                return (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase">
                        Pauta
                    </span>
                );
            case 'MATERIAL_PUBLICADO':
                return (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 uppercase">
                        Material
                    </span>
                );
            default:
                return null;
        }
    };

    if (loading) {
        return (
            <div className="flex flex-col gap-4 max-w-4xl">
                <div className="h-8 w-56 bg-gray-200 rounded-xl animate-pulse" />
                <div className="flex gap-2">
                    <div className="h-9 w-24 bg-gray-200 rounded-xl animate-pulse" />
                    <div className="h-9 w-28 bg-gray-200 rounded-xl animate-pulse" />
                </div>
                <div className="flex flex-col gap-3 mt-2">
                    {[1, 2, 3, 4].map((i) => (
                        <div
                            key={i}
                            className="bg-white border border-border rounded-2xl p-4 shadow-2xs flex flex-col gap-2.5 animate-pulse"
                        >
                            <div className="h-5 w-3/4 bg-gray-200 rounded" />
                            <div className="h-4 w-full bg-gray-100 rounded" />
                            <div className="h-3 w-1/4 bg-gray-100 rounded" />
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-6 max-w-4xl">
            {/* Cabecera y Acción Rápida */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-col">
                    <div className="flex items-center gap-2.5">
                        <h1 className="text-xl sm:text-2xl font-black tracking-tight text-heading">
                            Centro de Notificaciones
                        </h1>
                        {unreadCount > 0 && (
                            <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-primary text-white shadow-xs">
                                {unreadCount} nueva{unreadCount > 1 ? 's' : ''}
                            </span>
                        )}
                    </div>
                    <p className="text-xs text-neutral mt-0.5">
                        Alertas en tiempo real sobre generaciones de IA, actividad en evaluaciones y cursos.
                    </p>
                </div>

                {unreadCount > 0 && (
                    <button
                        type="button"
                        onClick={handleMarkAllAsRead}
                        disabled={markingAll}
                        className="btn btn-secondary btn-sm flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-xl text-xs font-semibold shrink-0 cursor-pointer shadow-xs"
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
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        filter === 'TODAS'
                            ? 'bg-white text-heading shadow-xs'
                            : 'text-neutral hover:text-heading'
                    }`}
                >
                    Todas ({notifications.length})
                </button>
                <button
                    type="button"
                    onClick={() => setFilter('NO_LEIDAS')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                        filter === 'NO_LEIDAS'
                            ? 'bg-white text-heading shadow-xs'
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
                <div className="bg-white border border-border rounded-3xl p-10 sm:p-12 text-center flex flex-col items-center justify-center gap-3 shadow-2xs">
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
                <div className="flex flex-col gap-3">
                    {displayedNotifications.map((notif) => {
                        const isUnread = !notif.leido;

                        return (
                            <div
                                key={notif.id}
                                onClick={() => handleNotificationClick(notif)}
                                className={`group p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer flex items-start gap-4 shadow-2xs hover:shadow-xs ${
                                    isUnread
                                        ? 'bg-white border-primary/30 ring-1 ring-primary/10 hover:border-primary/50'
                                        : 'bg-white/90 border-border hover:border-border/80 hover:bg-tertiary/20'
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

                                        <div className="flex items-center gap-1 text-[11px] text-placeholder shrink-0">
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
                                </div>

                                <div className="text-placeholder group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 self-center hidden sm:block">
                                    <ArrowRightIcon size={16} />
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
