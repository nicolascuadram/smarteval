import React, { useEffect } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { getHomeRouteByRole } from '../../utils/auth-helpers';
import type { RolUsuario } from '../../types/database.types';

interface AuthGuardProps {
    allowedRoles: RolUsuario[];
    children: React.ReactNode;
}

export const AuthGuard: React.FC<AuthGuardProps> = ({ allowedRoles, children }) => {
    const { user, status, loading } = useAuth();

    useEffect(() => {
        if (loading) return;

        // 1. Si no hay usuario autenticado, redirigir a /auth con redirect
        if (!user || status === 'UNAUTHENTICATED') {
            const currentPath = window.location.pathname + window.location.search;
            window.location.replace(`/auth?redirect=${encodeURIComponent(currentPath)}`);
            return;
        }

        // 2. Si el rol no está permitido en esta vista, redirigir a su portal correspondiente
        if (!allowedRoles.includes(user.rol)) {
            console.warn(`Acceso no autorizado: Rol ${user.rol} intentó acceder a ruta para ${allowedRoles.join(', ')}`);
            window.location.replace(getHomeRouteByRole(user.rol));
        }
    }, [user, status, loading, allowedRoles]);

    // Mientras se verifica la sesión inicial, mostrar pantalla de carga sutil
    if (loading || !user || !allowedRoles.includes(user.rol)) {
        return (
            <div className="w-full h-full min-h-[60vh] flex flex-col items-center justify-center gap-3">
                <div className="w-8 h-8 border-3 border-primary/20 border-t-primary rounded-full animate-spin" />
                <span className="text-xs font-semibold text-neutral/70">Verificando permisos de acceso...</span>
            </div>
        );
    }

    return <>{children}</>;
};

