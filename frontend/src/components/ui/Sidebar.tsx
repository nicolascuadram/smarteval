import React, { useState, useRef, useEffect } from 'react';
import {
    PanelLeftCloseIcon,
    CircleUserRoundIcon,
    BellIcon,
} from '@components/icons/react/Icons';
import { Logo } from './Logo';
import { useAuth } from '@core/hooks/useAuth';
import { feedback } from '@core/utils/feedback';
import type { Usuario } from '@core/types/database.types';
import { navigate } from 'astro:transitions/client';
import { NotificationService } from '@services/NotificationService';
import { NotificationRealtimeClient } from '@services/NotificationRealtimeClient';

import { useStore } from '@nanostores/react';
import { $sidebarCollapsed, setSidebarCollapsed, initSidebarState } from '@core/stores/uiStore';

export interface SidebarNavItem {
    id: string;
    label: string;
    href: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
}

export interface SidebarProps {
    brandHref?: string;
    navItems: SidebarNavItem[];
    activeTab?: string;
    initialUser?: Usuario | null;
    roleBadgeText: string;
    roleBadgeColor?: string;
    userDisplayNamePrefix?: string;
    defaultUserName?: string;
    defaultUserEmail?: string;
    settingsHref?: string;
    showNotifications?: boolean;
    notificationsHref?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
    brandHref = '/docente/cursos',
    navItems,
    activeTab = '',
    initialUser = null,
    roleBadgeText,
    roleBadgeColor = 'text-primary bg-primary/10',
    userDisplayNamePrefix = '',
    defaultUserName = 'Usuario',
    defaultUserEmail = 'usuario@smarteval.cl',
    showNotifications = true,
    notificationsHref = '/docente/notificaciones',
}) => {
    const { user: authUser, signOut } = useAuth();
    const user = authUser || initialUser;

    const isAyudante = user?.rol === 'ESTUDIANTE' || roleBadgeText?.toUpperCase() === 'AYUDANTE';
    const isAdmin = user?.rol === 'ADMIN' || roleBadgeText?.toUpperCase() === 'ADMINISTRADOR';

    const effectiveRoleBadgeText = isAyudante
        ? 'Ayudante'
        : isAdmin
        ? 'ADMINISTRADOR'
        : (roleBadgeText || 'Docente');

    const effectiveRoleBadgeColor = isAyudante
        ? 'text-primary bg-tertiary border border-secondary'
        : isAdmin
        ? 'text-error bg-error-bg border border-error-border'
        : (roleBadgeColor || 'text-primary bg-primary/10');

    const effectiveSubtitle = isAdmin
        ? 'Administración'
        : isAyudante
        ? 'Ayudante'
        : 'Docente';

    const fallbackUserName = isAyudante ? 'Ayudante' : defaultUserName;
    const fallbackUserEmail = isAyudante ? 'ayudante@utalca.cl' : defaultUserEmail;

    const isCollapsedStore = useStore($sidebarCollapsed);
    const [isHeaderHovered, setIsHeaderHovered] = useState(false);
    const [showUserMenu, setShowUserMenu] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const [isMounted, setIsMounted] = useState(false);
    const userMenuRef = useRef<HTMLDivElement>(null);

    // Evitar desajustes de hidratación (SSR vs primer render cliente) cuando el menú está colapsado
    const isCollapsed = isMounted ? isCollapsedStore : false;

    // Sincronizar estado colapsado guardado tras la hidratación inicial
    useEffect(() => {
        initSidebarState();
        setIsMounted(true);
    }, []);

    // Conteo y suscripción reactiva en tiempo real a notificaciones del usuario
    useEffect(() => {
        if (!showNotifications || !user?.id) return;

        // Carga inicial
        NotificationService.getUnreadCount(user.id)
            .then((count) => setUnreadCount(count))
            .catch(() => {});

        // Suscripción WebSocket Supabase Realtime (sin polling)
        const unsubscribe = NotificationRealtimeClient.subscribe({
            userId: user.id,
            onInsert: () => {
                setUnreadCount((prev) => prev + 1);
            },
            onUpdate: () => {
                NotificationService.getUnreadCount(user.id)
                    .then((count) => setUnreadCount(count))
                    .catch(() => {});
            },
            onDelete: () => {
                NotificationService.getUnreadCount(user.id)
                    .then((count) => setUnreadCount(count))
                    .catch(() => {});
            },
        });

        // Sincronización cruzada ante eventos de ventana
        const handleGlobalUpdate = () => {
            NotificationService.getUnreadCount(user.id)
                .then((count) => setUnreadCount(count))
                .catch(() => {});
        };

        window.addEventListener('notifications-updated', handleGlobalUpdate);

        return () => {
            unsubscribe();
            window.removeEventListener('notifications-updated', handleGlobalUpdate);
        };
    }, [user?.id, showNotifications]);

    // Cerrar el menú de usuario al hacer clic fuera
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
                setShowUserMenu(false);
            }
        };

        if (showUserMenu) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showUserMenu]);

    const handleSignOut = async () => {
        try {
            await signOut();
            feedback.info('Sesión cerrada', 'Has cerrado sesión correctamente.');
            navigate('/auth');
        } catch (error) {
            console.error('Error al cerrar sesión:', error);
            window.location.href = '/auth';
        }
    };

    // Formatear nombre para mostrar
    const displayName = user?.nombre_completo
        ? `${userDisplayNamePrefix}${user.nombre_completo}`
        : fallbackUserName;

    return (
        <aside
            className={`h-screen sticky top-0 bg-surface border-r border-border flex flex-col justify-between transition-all duration-300 z-40 ${isCollapsed ? 'w-20' : 'w-64'
                }`}
        >
            {/* Header del Sidebar */}
            <div>
                <div className="min-h-20 h-20">
                    {isCollapsed ? (
                        <div className="flex items-center justify-center py-4.5 border-b border-border/50 min-h-20 h-20">
                            <button
                                type="button"
                                onClick={() => {
                                    setSidebarCollapsed(false);
                                    setIsHeaderHovered(false);
                                }}
                                onMouseEnter={() => setIsHeaderHovered(true)}
                                onMouseLeave={() => setIsHeaderHovered(false)}
                                className="relative rounded-xl hover:bg-tertiary text-primary focus-visible:outline-2 focus-visible:outline-primary transition-colors flex items-center justify-center cursor-pointer w-11 h-11"
                                title="Expandir menú"
                                aria-label="Expandir menú"
                            >
                                <div
                                    className={`transition-all duration-200 ${isHeaderHovered ? 'opacity-0 scale-75 pointer-events-none' : 'opacity-100 scale-100'
                                        }`}
                                >
                                    <Logo size="md" mode="icon" variant="badge" />
                                </div>
                                <div
                                    className={`absolute inset-0 flex items-center justify-center transition-all duration-200 ${isHeaderHovered ? 'opacity-100 scale-100' : 'opacity-0 scale-75 pointer-events-none'
                                        }`}
                                >
                                    <PanelLeftCloseIcon size={22} className="rotate-180 text-neutral hover:text-heading shrink-0" />
                                </div>
                            </button>
                        </div>
                    ) : (
                        <div className="flex items-center justify-between px-6 py-6 border-b border-border/50 min-h-20 h-20">
                            <Logo
                                size="md"
                                href={brandHref}
                                subtitle={effectiveSubtitle}
                            />
                            <button
                                type="button"
                                onClick={() => setSidebarCollapsed(true)}
                                className="text-neutral hover:text-heading p-1.5 rounded-lg hover:bg-tertiary focus-visible:outline-2 focus-visible:outline-primary transition-colors cursor-pointer"
                                title="Colapsar menú"
                                aria-label="Colapsar menú"
                            >
                                <PanelLeftCloseIcon size={22} />
                            </button>
                        </div>
                    )}
                </div>

                {/* Navegación Principal (Contextual al Nivel) */}
                <nav className="p-4 flex flex-col gap-1.5">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeTab === item.id;

                        return (
                            <a
                                key={item.id}
                                href={item.href}
                                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all no-underline focus-visible:outline-2 focus-visible:outline-primary ${isActive
                                        ? 'bg-secondary/40 text-primary font-semibold'
                                        : 'text-neutral hover:bg-tertiary/80 hover:text-heading'
                                    } ${isCollapsed ? 'justify-center' : ''}`}
                            >
                                <Icon size={20} className={isActive ? 'text-primary' : 'text-neutral'} />
                                {!isCollapsed && (
                                    <span className="flex-1 truncate">{item.label}</span>
                                )}
                            </a>
                        );
                    })}
                </nav>
            </div>

            {/* Footer del Sidebar: Notificaciones Globales y Perfil */}
            <div className="p-4 border-t border-border/50 flex flex-col gap-2">
                {/* Acceso Global a Notificaciones (exclusivo para roles que reciben avisos) */}
                {showNotifications && (
                    <a
                        href={notificationsHref}
                        className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all no-underline focus-visible:outline-2 focus-visible:outline-primary ${
                            activeTab === 'notificaciones'
                                ? 'bg-secondary/40 text-primary font-semibold'
                                : 'text-neutral hover:bg-tertiary/80 hover:text-heading'
                        } ${isCollapsed ? 'justify-center relative' : 'justify-between'}`}
                        title="Notificaciones"
                    >
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="relative flex items-center justify-center shrink-0">
                                <BellIcon size={20} className={activeTab === 'notificaciones' ? 'text-primary' : 'text-neutral'} />
                                {unreadCount > 0 && isCollapsed && (
                                    <span className="absolute -top-1 -right-1 flex items-center justify-center min-w-3.5 h-3.5 px-0.5 rounded-full bg-primary text-white text-badge font-bold leading-none shadow-xs">
                                        {unreadCount > 99 ? '99+' : unreadCount}
                                    </span>
                                )}
                            </div>
                            {!isCollapsed && <span className="truncate">Notificaciones</span>}
                        </div>
                        {!isCollapsed && unreadCount > 0 && (
                            <span className="flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-primary text-white text-micro font-bold leading-none shrink-0 shadow-xs">
                                {unreadCount > 99 ? '99+' : unreadCount}
                            </span>
                        )}
                    </a>
                )}

                {/* Menú de Usuario */}
                <div className="relative" ref={userMenuRef}>
                    <button
                        type="button"
                        onClick={() => setShowUserMenu(!showUserMenu)}
                        className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-neutral hover:bg-tertiary hover:text-heading focus-visible:outline-2 focus-visible:outline-primary transition-colors text-left cursor-pointer ${isCollapsed ? 'justify-center' : ''
                            }`}
                        title={displayName}
                        aria-label={`Perfil de usuario (${displayName})`}
                    >
                        <CircleUserRoundIcon size={22} className="text-neutral shrink-0" />
                        {!isCollapsed && (
                            <div className="flex flex-col truncate">
                                {isMounted && user ? (
                                    <>
                                        <span className="text-sm font-semibold text-heading truncate">{displayName}</span>
                                        <span className="text-xs text-placeholder truncate">{user.correo}</span>
                                    </>
                                ) : (
                                    <div className="flex flex-col gap-1 py-0.5">
                                        <div className="h-3.5 w-24 bg-neutral/20 rounded animate-pulse" />
                                        <div className="h-2.5 w-32 bg-neutral/10 rounded animate-pulse" />
                                    </div>
                                )}
                            </div>
                        )}
                    </button>

                    {showUserMenu && (
                        <div className="absolute bottom-full left-0 mb-2 w-56 bg-surface border border-border rounded-xl shadow-lg p-2 z-50 animate-in fade-in slide-in-from-bottom-2">
                            <div className="px-3 py-2 border-b border-border/50">
                                <p className="text-sm font-semibold text-heading truncate" suppressHydrationWarning>{user?.nombre_completo || fallbackUserName}</p>
                                <p className="text-xs text-placeholder truncate" suppressHydrationWarning>{user?.correo || fallbackUserEmail}</p>
                                <span className={`inline-block mt-1 text-badge font-bold uppercase tracking-wider px-2 py-0.5 rounded ${effectiveRoleBadgeColor}`}>
                                    {effectiveRoleBadgeText}
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={handleSignOut}
                                className="w-full text-left px-3 py-2 text-sm text-error hover:bg-error-bg focus-visible:outline-2 focus-visible:outline-error rounded-lg mt-1 font-medium transition-colors cursor-pointer"
                            >
                                Cerrar Sesión
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </aside>
    );
};
