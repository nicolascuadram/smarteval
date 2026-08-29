import React, { useEffect, useState } from 'react';
import { AuthService } from '../../services/AuthService';
import { getHomeRouteByRole } from '../../utils/auth-helpers';
import type { RolUsuario, Usuario } from '../../types/database.types';

interface AuthGuardProps {
    allowedRoles: RolUsuario[];
    children: React.ReactNode;
}

export const AuthGuard: React.FC<AuthGuardProps> = ({ allowedRoles, children }) => {
    const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);
    const [currentUser, setCurrentUser] = useState<Usuario | null>(null);

    useEffect(() => {
        let isMounted = true;

        const checkAccess = async () => {
            try {
                const profile = await AuthService.getUserProfile();

                if (!isMounted) return;

                // 1. Si no hay usuario autenticado, redirigir a /auth con redirect
                if (!profile) {
                    const currentPath = window.location.pathname + window.location.search;
                    window.location.replace(`/auth?redirect=${encodeURIComponent(currentPath)}`);
                    return;
                }

                // 2. Si el rol no está permitido en esta vista, redirigir a su portal correspondiente
                if (!allowedRoles.includes(profile.rol)) {
                    console.warn(`Acceso no autorizado: Rol ${profile.rol} intentó acceder a ruta para ${allowedRoles.join(', ')}`);
                    window.location.replace(getHomeRouteByRole(profile.rol));
                    return;
                }

                // 3. Usuario autorizado
                setCurrentUser(profile);
                setIsAuthorized(true);
            } catch (error) {
                console.error('Error verificando permisos de acceso:', error);
                if (isMounted) {
                    window.location.replace('/auth');
                }
            }
        };

        checkAccess();

        return () => {
            isMounted = false;
        };
    }, [allowedRoles]);

    // Mientras se verifica la sesión y el rol, mostrar pantalla de carga sutil
    if (isAuthorized === null || !isAuthorized) {
        return (
            <div className="w-full h-full min-h-[60vh] flex flex-col items-center justify-center gap-3">
                <div className="w-8 h-8 border-3 border-primary/20 border-t-primary rounded-full animate-spin" />
                <span className="text-xs font-semibold text-neutral/70">Verificando permisos de acceso...</span>
            </div>
        );
    }

    return <>{children}</>;
};
