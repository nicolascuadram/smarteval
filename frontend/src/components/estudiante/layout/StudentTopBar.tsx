import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../hooks/useAuth';
import { NotificationService } from '../../../services/NotificationService';
import { NotificationRealtimeClient } from '../../../services/NotificationRealtimeClient';
import {
    GraduationCapIcon,
    ScanQrCodeIcon,
    BellIcon,
    ArrowLeftIcon,
    LogInIcon,
} from '../../icons/react/Icons';

interface StudentTopBarProps {
    title?: string;
    showBack?: boolean;
    backUrl?: string;
    currentPath?: string;
}

export const StudentTopBar: React.FC<StudentTopBarProps> = ({
    title,
    showBack = false,
    backUrl = '/estudiante',
    currentPath: propPath,
}) => {
    const { user } = useAuth();
    const [currentPath, setCurrentPath] = useState(propPath || '');
    const [unreadCount, setUnreadCount] = useState<number>(0);
    const [isPwa, setIsPwa] = useState(false);
    const [isMounted, setIsMounted] = useState(false);

    useEffect(() => {
        setIsMounted(true);
        if (typeof window !== 'undefined') {
            setCurrentPath(window.location.pathname + window.location.search);
            const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone;
            setIsPwa(!!isStandalone);
        }
    }, [propPath]);

    useEffect(() => {
        if (!user?.id) return;

        let active = true;
        const fetchUnread = async () => {
            try {
                const count = await NotificationService.getUnreadCount(user.id);
                if (active) setUnreadCount(count);
            } catch (err) {
                // Silencioso
            }
        };

        // Carga inicial
        fetchUnread();

        // Suscripción reactiva WebSocket en tiempo real
        const unsubscribe = NotificationRealtimeClient.subscribe({
            userId: user.id,
            onInsert: () => fetchUnread(),
            onUpdate: () => fetchUnread(),
            onDelete: () => fetchUnread(),
        });

        const handleNotifUpdate = () => fetchUnread();
        window.addEventListener('notifications-updated', handleNotifUpdate);

        return () => {
            active = false;
            unsubscribe();
            window.removeEventListener('notifications-updated', handleNotifUpdate);
        };
    }, [user?.id]);

    const displayName = user?.nombre_completo || (user as any)?.nombre || 'Estudiante';
    const firstName = displayName.split(' ')[0];
    const initials = displayName
        .split(' ')
        .filter(Boolean)
        .map((n: string) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase() || 'ES';

    const isAuthenticated = isMounted && !!user;
    const pathname = currentPath.split('?')[0];
    const isInicio = pathname === '/estudiante' || pathname === '/estudiante/';
    const isPublicHome = pathname === '/' || pathname === '';
    const isCursos = pathname.startsWith('/estudiante/curso');
    const isAvisos = pathname.startsWith('/estudiante/notificaciones');
    const isEscaner = pathname.startsWith('/escaner');
    const isAuth = pathname.startsWith('/auth');

    const redirectTarget = currentPath || propPath || '/';
    const loginUrl = `/auth?redirect=${encodeURIComponent(redirectTarget)}`;
    const effectiveBackUrl = (!isAuthenticated && (backUrl === '/estudiante' || backUrl === '/estudiante/')) ? '/' : backUrl;

    return (
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-border">
            <div className="w-full px-4 sm:px-6 lg:px-12 h-16 flex items-center justify-between">
                {/* Lado Izquierdo: Marca o Navegación de Regreso */}
                <div className="flex items-center gap-3">
                    {showBack ? (
                        <a
                            href={effectiveBackUrl}
                            className="w-11 h-11 sm:w-9 sm:h-9 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 rounded-xl border border-border bg-white flex items-center justify-center text-body hover:text-heading hover:bg-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors shadow-2xs"
                            aria-label="Regresar a la página anterior"
                        >
                            <ArrowLeftIcon size={18} />
                        </a>
                    ) : (
                        <a
                            href={isAuthenticated ? '/estudiante' : '/'}
                            className="flex items-center gap-2.5 text-heading no-underline group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 rounded-xl"
                        >
                            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all">
                                <GraduationCapIcon size={22} />
                            </div>
                            <div className="flex flex-col">
                                <span className="font-bold text-base tracking-tight leading-none text-heading">
                                    SmartEval
                                </span>
                                <span className="text-[10px] text-neutral font-medium uppercase tracking-wider">
                                    Portal Alumno
                                </span>
                            </div>
                        </a>
                    )}

                    {/* Título en subpáginas móviles */}
                    {title && showBack && (
                        <div className="flex flex-col truncate ml-1">
                            <h1 className="text-sm sm:text-base font-bold text-heading truncate">
                                {title}
                            </h1>
                        </div>
                    )}
                </div>

                {/* Navegación Desktop (Oculta en Mobile y en vistas focalizadas como Escáner y Auth) */}
                {!isEscaner && !isAuth && (
                    <nav className="hidden md:flex items-center gap-1" aria-label="Navegación principal">
                        {isAuthenticated ? (
                            <>
                                <a
                                    href="/estudiante"
                                    aria-current={isInicio ? 'page' : undefined}
                                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                                        isInicio ? 'bg-primary/10 text-primary font-semibold' : 'text-body hover:text-heading hover:bg-tertiary'
                                    }`}
                                >
                                    Inicio
                                </a>
                                <a
                                    href="/estudiante/cursos"
                                    aria-current={isCursos ? 'page' : undefined}
                                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                                        isCursos ? 'bg-primary/10 text-primary font-semibold' : 'text-body hover:text-heading hover:bg-tertiary'
                                    }`}
                                >
                                    Mis Cursos
                                </a>
                                <a
                                    href="/estudiante/notificaciones"
                                    aria-current={isAvisos ? 'page' : undefined}
                                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors relative flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                                        isAvisos ? 'bg-primary/10 text-primary font-semibold' : 'text-body hover:text-heading hover:bg-tertiary'
                                    }`}
                                >
                                    <span>Avisos</span>
                                    {unreadCount > 0 && (
                                        <span className="bg-error text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                                            {unreadCount}
                                        </span>
                                    )}
                                </a>
                                <a
                                    href="/escaner"
                                    aria-current={isEscaner ? 'page' : undefined}
                                    className="ml-2 btn btn-primary btn-sm flex items-center gap-1.5 py-1.5 px-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                                >
                                    <ScanQrCodeIcon size={15} />
                                    <span>Escanear QR</span>
                                </a>
                            </>
                        ) : (
                            <>
                                <a
                                    href="/"
                                    aria-current={isPublicHome ? 'page' : undefined}
                                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                                        isPublicHome ? 'bg-primary/10 text-primary font-semibold' : 'text-body hover:text-heading hover:bg-tertiary'
                                    }`}
                                >
                                    Inicio
                                </a>
                                <a
                                    href="/escaner"
                                    aria-current={isEscaner ? 'page' : undefined}
                                    className="ml-2 btn btn-primary btn-sm flex items-center gap-1.5 py-1.5 px-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                                >
                                    <ScanQrCodeIcon size={15} />
                                    <span>Escanear QR</span>
                                </a>
                            </>
                        )}
                    </nav>
                )}

                {/* Lado Derecho: Indicadores, Notificaciones y Perfil O Botón Contextual */}
                <div className="flex items-center gap-2">
                    {/* Badge PWA si está instalada */}
                    {isPwa && (
                        <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary/50 text-primary text-[10px] font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                            PWA
                        </span>
                    )}

                    {isAuthenticated ? (
                        <>
                            {/* Campana de Notificaciones (Visible en mobile topbar con target >= 44x44px) */}
                            <a
                                href="/estudiante/notificaciones"
                                className="md:hidden relative w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl border border-border bg-white flex items-center justify-center text-body hover:text-heading hover:bg-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors shadow-2xs"
                                aria-label={`Notificaciones ${unreadCount > 0 ? `(${unreadCount} pendientes)` : ''}`}
                            >
                                <BellIcon size={20} />
                                {unreadCount > 0 && (
                                    <span className="absolute -top-1 -right-1 bg-error text-white text-[9px] font-bold min-w-[17px] h-[17px] px-1 rounded-full flex items-center justify-center ring-2 ring-white">
                                        {unreadCount > 9 ? '9+' : unreadCount}
                                    </span>
                                )}
                            </a>

                            {/* Avatar y enlace de perfil con target ergonómico >= 44x44px */}
                            <a
                                href="/estudiante/perfil"
                                className="flex items-center gap-2 min-w-[44px] min-h-[44px] justify-center sm:justify-start p-1 sm:pl-1 sm:pr-2.5 rounded-full hover:bg-tertiary border border-transparent hover:border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-all"
                                aria-label={`Mi perfil (${firstName})`}
                            >
                                <div className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center text-xs font-bold tracking-tight shadow-2xs">
                                    {initials}
                                </div>
                                <span className="hidden sm:inline text-xs font-medium text-heading">
                                    {firstName}
                                </span>
                            </a>
                        </>
                    ) : isAuth ? (
                        /* En la vista de autenticación, mostrar botón para Escanear QR en lugar de Iniciar Sesión */
                        <a
                            href="/escaner"
                            className="btn btn-secondary min-h-[44px] sm:min-h-[36px] flex items-center gap-1.5 py-2 sm:py-1.5 px-3.5 sm:px-3 text-xs font-semibold rounded-xl border border-border bg-white text-heading hover:bg-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-all shadow-2xs no-underline"
                            aria-label="Ir al escáner de códigos QR"
                        >
                            <ScanQrCodeIcon size={16} className="text-primary" />
                            <span>Escanear QR</span>
                        </a>
                    ) : (
                        <a
                            href={loginUrl}
                            className="btn btn-primary min-h-[44px] sm:min-h-[36px] flex items-center gap-1.5 py-2 sm:py-1.5 px-3.5 sm:px-3 text-xs font-semibold rounded-xl shadow-2xs no-underline active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-all"
                        >
                            <LogInIcon size={15} />
                            <span>Iniciar Sesión</span>
                        </a>
                    )}
                </div>
            </div>
        </header>
    );
};

