import React, { useEffect, useState } from 'react';
import { useAuth } from '@core/hooks/useAuth';
import { NotificationService } from '@services/NotificationService';
import { NotificationRealtimeClient } from '@services/NotificationRealtimeClient';
import {
    HouseIcon,
    BookOpenIcon,
    ScanQrCodeIcon,
    BellIcon,
    CircleUserRoundIcon,
    LogInIcon,
} from '@components/icons/react/Icons';

interface StudentBottomNavProps {
    currentPath?: string;
}

export const StudentBottomNav: React.FC<StudentBottomNavProps> = ({ currentPath: propPath }) => {
    const { user } = useAuth();
    const [currentPath, setCurrentPath] = useState(propPath || '');
    const [unreadCount, setUnreadCount] = useState<number>(0);
    const [isMounted, setIsMounted] = useState(false);

    // Sincronizar ruta en cliente
    useEffect(() => {
        setIsMounted(true);
        if (typeof window !== 'undefined') {
            setCurrentPath(window.location.pathname + window.location.search);
        }
    }, [propPath]);

    // Consultar notificaciones no leídas de forma reactiva en tiempo real
    useEffect(() => {
        if (!user?.id) return;

        let active = true;
        const fetchUnread = async () => {
            try {
                const count = await NotificationService.getUnreadCount(user.id);
                if (active) setUnreadCount(count);
            } catch (err) {
                // Silencioso para no romper la navegación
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

        const handleNotifUpdate = () => {
            fetchUnread();
        };
        window.addEventListener('notifications-updated', handleNotifUpdate);

        return () => {
            active = false;
            unsubscribe();
            window.removeEventListener('notifications-updated', handleNotifUpdate);
        };
    }, [user?.id]);

    const isAuthenticated = isMounted && !!user;
    const pathname = currentPath.split('?')[0];
    const isInicio = pathname === '/estudiante' || pathname === '/estudiante/';
    const isPublicHome = pathname === '/' || pathname === '';
    const isCursos = pathname.startsWith('/estudiante/curso');
    const isAvisos = pathname.startsWith('/estudiante/notificaciones');
    const isPerfil = pathname.startsWith('/estudiante/perfil');
    const isEscaner = pathname.startsWith('/escaner');
    const isAuth = pathname.startsWith('/auth');

    const redirectTarget = currentPath || propPath || '/';
    const isRootOrAuth = redirectTarget === '/' || redirectTarget === '' || redirectTarget.startsWith('/auth');
    const loginUrl = isRootOrAuth ? '/auth' : `/auth?redirect=${encodeURIComponent(redirectTarget)}`;

    return (
        <nav
            aria-label="Navegación principal del estudiante"
            className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-surface/95 backdrop-blur-md border-t border-border shadow-[0_-4px_25px_rgba(0,0,0,0.06)] pb-[env(safe-area-inset-bottom,0px)]"
        >
            <div className="flex items-center justify-around h-16 max-w-md mx-auto px-2 relative">
                {isAuthenticated ? (
                    <>
                        {/* 1. Inicio */}
                        <a
                            href="/estudiante"
                            aria-current={isInicio ? 'page' : undefined}
                            className={`flex flex-col items-center justify-center flex-1 h-full min-h-[44px] py-1 transition-colors relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset rounded-lg ${
                                isInicio ? 'text-primary font-semibold' : 'text-neutral hover:text-heading'
                            }`}
                        >
                            <HouseIcon size={22} className={isInicio ? 'stroke-[2.5]' : 'stroke-2'} />
                            <span className="text-micro mt-1 tracking-tight">Inicio</span>
                            {isInicio && (
                                <span className="absolute bottom-0 w-8 h-0.5 bg-primary rounded-full" />
                            )}
                        </a>

                        {/* 2. Mis Cursos */}
                        <a
                            href="/estudiante/cursos"
                            aria-current={isCursos ? 'page' : undefined}
                            className={`flex flex-col items-center justify-center flex-1 h-full min-h-[44px] py-1 transition-colors relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset rounded-lg ${
                                isCursos ? 'text-primary font-semibold' : 'text-neutral hover:text-heading'
                            }`}
                        >
                            <BookOpenIcon size={22} className={isCursos ? 'stroke-[2.5]' : 'stroke-2'} />
                            <span className="text-micro mt-1 tracking-tight">Cursos</span>
                            {isCursos && (
                                <span className="absolute bottom-0 w-8 h-0.5 bg-primary rounded-full" />
                            )}
                        </a>

                        {/* 3. Botón Central Escáner QR Destacado (56x56px touch target) */}
                        <div className="flex flex-col items-center justify-center flex-1 relative -top-3">
                            <a
                                href="/escaner"
                                aria-label="Abrir cámara y escanear código QR"
                                aria-current={isEscaner ? 'page' : undefined}
                                className={`w-14 h-14 rounded-full bg-primary hover:bg-primary/95 text-white flex items-center justify-center shadow-lg shadow-primary/35 active:scale-95 transition-all transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/60 ${
                                    isEscaner ? 'ring-4 ring-primary/40' : 'ring-4 ring-surface'
                                }`}
                            >
                                <ScanQrCodeIcon size={26} className="stroke-[2.2]" />
                            </a>
                            <span className={`text-badge font-bold mt-1 tracking-wider uppercase ${
                                isEscaner ? 'text-primary font-extrabold' : 'text-neutral'
                            }`}>
                                QR
                            </span>
                        </div>

                        {/* 4. Avisos / Notificaciones */}
                        <a
                            href="/estudiante/notificaciones"
                            aria-current={isAvisos ? 'page' : undefined}
                            className={`flex flex-col items-center justify-center flex-1 h-full min-h-[44px] py-1 transition-colors relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset rounded-lg ${
                                isAvisos ? 'text-primary font-semibold' : 'text-neutral hover:text-heading'
                            }`}
                        >
                            <div className="relative">
                                <BellIcon size={22} className={isAvisos ? 'stroke-[2.5]' : 'stroke-2'} />
                                {unreadCount > 0 && (
                                    <span className="absolute -top-1.5 -right-2 bg-error text-white text-badge font-bold min-w-[17px] h-[17px] px-1 rounded-full flex items-center justify-center ring-2 ring-surface animate-pulse">
                                        {unreadCount > 99 ? '99+' : unreadCount}
                                    </span>
                                )}
                            </div>
                            <span className="text-micro mt-1 tracking-tight">Avisos</span>
                            {isAvisos && (
                                <span className="absolute bottom-0 w-8 h-0.5 bg-primary rounded-full" />
                            )}
                        </a>

                        {/* 5. Perfil / Cuenta */}
                        <a
                            href="/estudiante/perfil"
                            aria-current={isPerfil ? 'page' : undefined}
                            className={`flex flex-col items-center justify-center flex-1 h-full min-h-[44px] py-1 transition-colors relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset rounded-lg ${
                                isPerfil ? 'text-primary font-semibold' : 'text-neutral hover:text-heading'
                            }`}
                        >
                            <CircleUserRoundIcon size={22} className={isPerfil ? 'stroke-[2.5]' : 'stroke-2'} />
                            <span className="text-micro mt-1 tracking-tight">Perfil</span>
                            {isPerfil && (
                                <span className="absolute bottom-0 w-8 h-0.5 bg-primary rounded-full" />
                            )}
                        </a>
                    </>
                ) : (
                    <>
                        {/* 1. Inicio Público */}
                        <a
                            href="/"
                            aria-current={isPublicHome ? 'page' : undefined}
                            className={`flex flex-col items-center justify-center flex-1 h-full min-h-[44px] py-1 transition-colors relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset rounded-lg ${
                                isPublicHome ? 'text-primary font-semibold' : 'text-neutral hover:text-heading'
                            }`}
                        >
                            <HouseIcon size={22} className={isPublicHome ? 'stroke-[2.5]' : 'stroke-2'} />
                            <span className="text-micro mt-1 tracking-tight">Inicio</span>
                            {isPublicHome && (
                                <span className="absolute bottom-0 w-8 h-0.5 bg-primary rounded-full" />
                            )}
                        </a>

                        {/* 2. Botón Central Escáner QR Destacado (56x56px touch target) */}
                        <div className="flex flex-col items-center justify-center flex-1 relative -top-3">
                            <a
                                href="/escaner"
                                aria-label="Abrir cámara y escanear código QR"
                                aria-current={isEscaner ? 'page' : undefined}
                                className={`w-14 h-14 rounded-full bg-primary hover:bg-primary/95 text-white flex items-center justify-center shadow-lg shadow-primary/35 active:scale-95 transition-all transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/60 ${
                                    isEscaner ? 'ring-4 ring-primary/40' : 'ring-4 ring-surface'
                                }`}
                            >
                                <ScanQrCodeIcon size={26} className="stroke-[2.2]" />
                            </a>
                            <span className={`text-badge font-bold mt-1 tracking-wider uppercase ${
                                isEscaner ? 'text-primary font-extrabold' : 'text-neutral'
                            }`}>
                                QR
                            </span>
                        </div>

                        {/* 3. Ingresar / Acceder */}
                        <a
                            href={loginUrl}
                            aria-current={isAuth ? 'page' : undefined}
                            className={`flex flex-col items-center justify-center flex-1 h-full min-h-[44px] py-1 transition-colors relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset rounded-lg ${
                                isAuth ? 'text-primary font-semibold' : 'text-neutral hover:text-heading'
                            }`}
                        >
                            <LogInIcon size={22} className={isAuth ? 'stroke-[2.5]' : 'stroke-2'} />
                            <span className="text-micro mt-1 tracking-tight">Ingresar</span>
                            {isAuth && (
                                <span className="absolute bottom-0 w-8 h-0.5 bg-primary rounded-full" />
                            )}
                        </a>
                    </>
                )}
            </div>
        </nav>
    );
};
