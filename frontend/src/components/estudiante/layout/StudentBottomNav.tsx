import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../hooks/useAuth';
import { NotificationService } from '../../../services/NotificationService';
import {
    HouseIcon,
    BookOpenIcon,
    ScanQrCodeIcon,
    BellIcon,
    CircleUserRoundIcon,
} from '../../icons/react/Icons';

interface StudentBottomNavProps {
    currentPath?: string;
}

export const StudentBottomNav: React.FC<StudentBottomNavProps> = ({ currentPath: propPath }) => {
    const { user } = useAuth();
    const [currentPath, setCurrentPath] = useState(propPath || '');
    const [unreadCount, setUnreadCount] = useState<number>(0);

    // Sincronizar ruta en cliente
    useEffect(() => {
        if (typeof window !== 'undefined') {
            setCurrentPath(window.location.pathname);
        }
    }, [propPath]);

    // Consultar notificaciones no leídas periódicamente y tras eventos
    useEffect(() => {
        if (!user?.id) return;

        let isMounted = true;
        const fetchUnread = async () => {
            try {
                const count = await NotificationService.getUnreadCount(user.id);
                if (isMounted) setUnreadCount(count);
            } catch (err) {
                // Silencioso para no romper la navegación
            }
        };

        fetchUnread();
        const interval = setInterval(fetchUnread, 30000);

        const handleNotifUpdate = () => {
            fetchUnread();
        };
        window.addEventListener('notifications-updated', handleNotifUpdate);

        return () => {
            isMounted = false;
            clearInterval(interval);
            window.removeEventListener('notifications-updated', handleNotifUpdate);
        };
    }, [user?.id]);

    const isInicio = currentPath === '/estudiante' || currentPath === '/estudiante/';
    const isCursos = currentPath.startsWith('/estudiante/curso');
    const isAvisos = currentPath.startsWith('/estudiante/notificaciones');
    const isPerfil = currentPath.startsWith('/estudiante/perfil');

    return (
        <nav
            aria-label="Navegación principal del estudiante"
            className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-white/95 backdrop-blur-md border-t border-border shadow-[0_-4px_25px_rgba(0,0,0,0.06)] pb-[env(safe-area-inset-bottom,0px)]"
        >
            <div className="flex items-center justify-around h-16 max-w-md mx-auto px-2 relative">
                {/* 1. Inicio */}
                <a
                    href="/estudiante"
                    className={`flex flex-col items-center justify-center flex-1 py-1 transition-colors relative ${
                        isInicio ? 'text-primary font-semibold' : 'text-neutral hover:text-heading'
                    }`}
                >
                    <HouseIcon size={22} className={isInicio ? 'stroke-[2.5]' : 'stroke-2'} />
                    <span className="text-[11px] mt-1 tracking-tight">Inicio</span>
                    {isInicio && (
                        <span className="absolute bottom-0 w-8 h-0.5 bg-primary rounded-full" />
                    )}
                </a>

                {/* 2. Mis Cursos */}
                <a
                    href="/estudiante/cursos"
                    className={`flex flex-col items-center justify-center flex-1 py-1 transition-colors relative ${
                        isCursos ? 'text-primary font-semibold' : 'text-neutral hover:text-heading'
                    }`}
                >
                    <BookOpenIcon size={22} className={isCursos ? 'stroke-[2.5]' : 'stroke-2'} />
                    <span className="text-[11px] mt-1 tracking-tight">Cursos</span>
                    {isCursos && (
                        <span className="absolute bottom-0 w-8 h-0.5 bg-primary rounded-full" />
                    )}
                </a>

                {/* 3. Botón Central Escáner QR Destacado */}
                <div className="flex flex-col items-center justify-center flex-1 relative -top-3">
                    <a
                        href="/escaner"
                        aria-label="Abrir cámara y escanear código QR"
                        className="w-14 h-14 rounded-full bg-primary hover:bg-primary/95 text-white flex items-center justify-center shadow-lg shadow-primary/35 ring-4 ring-white active:scale-95 transition-all transform hover:-translate-y-0.5"
                    >
                        <ScanQrCodeIcon size={26} className="stroke-[2.2]" />
                    </a>
                    <span className="text-[10px] font-bold text-primary mt-1 tracking-wider uppercase">
                        QR
                    </span>
                </div>

                {/* 4. Avisos / Notificaciones */}
                <a
                    href="/estudiante/notificaciones"
                    className={`flex flex-col items-center justify-center flex-1 py-1 transition-colors relative ${
                        isAvisos ? 'text-primary font-semibold' : 'text-neutral hover:text-heading'
                    }`}
                >
                    <div className="relative">
                        <BellIcon size={22} className={isAvisos ? 'stroke-[2.5]' : 'stroke-2'} />
                        {unreadCount > 0 && (
                            <span className="absolute -top-1.5 -right-2 bg-error text-white text-[10px] font-bold min-w-[17px] h-[17px] px-1 rounded-full flex items-center justify-center ring-2 ring-white animate-pulse">
                                {unreadCount > 99 ? '99+' : unreadCount}
                            </span>
                        )}
                    </div>
                    <span className="text-[11px] mt-1 tracking-tight">Avisos</span>
                    {isAvisos && (
                        <span className="absolute bottom-0 w-8 h-0.5 bg-primary rounded-full" />
                    )}
                </a>

                {/* 5. Perfil / Cuenta */}
                <a
                    href="/estudiante/perfil"
                    className={`flex flex-col items-center justify-center flex-1 py-1 transition-colors relative ${
                        isPerfil ? 'text-primary font-semibold' : 'text-neutral hover:text-heading'
                    }`}
                >
                    <CircleUserRoundIcon size={22} className={isPerfil ? 'stroke-[2.5]' : 'stroke-2'} />
                    <span className="text-[11px] mt-1 tracking-tight">Perfil</span>
                    {isPerfil && (
                        <span className="absolute bottom-0 w-8 h-0.5 bg-primary rounded-full" />
                    )}
                </a>
            </div>
        </nav>
    );
};
