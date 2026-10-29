import React, { useEffect, useState } from 'react';
import { useAuth } from '@core/hooks/useAuth';
import { getHomeRouteByRole } from '@core/utils/auth-helpers';
import { supabase } from '@core/utils/supabase';
import type { RolUsuario } from '@core/types/database.types';

interface AuthGuardProps {
    allowedRoles: RolUsuario[];
    courseId?: string;
    children: React.ReactNode;
}

export const AuthGuard: React.FC<AuthGuardProps> = ({ allowedRoles, courseId, children }) => {
    const { user, status, loading } = useAuth();
    const [isCourseGestor, setIsCourseGestor] = useState<boolean | null>(null);

    // Verificar si el usuario tiene rol directo o si es un ayudante contextual del curso
    useEffect(() => {
        if (!user || loading) return;

        if (allowedRoles.includes(user.rol)) {
            setIsCourseGestor(true);
            return;
        }

        // Si es ESTUDIANTE pero se proporciona courseId, verificar si es Ayudante asignado
        if (user.rol === 'ESTUDIANTE' && courseId) {
            Promise.resolve(
                supabase
                    .from('tabla_gestor_curso')
                    .select('id')
                    .eq('ref_curso', courseId)
                    .eq('ref_usuario', user.id)
                    .maybeSingle()
            )
                .then(({ data, error }) => {
                    if (!error && data) {
                        setIsCourseGestor(true);
                    } else {
                        setIsCourseGestor(false);
                    }
                })
                .catch(() => setIsCourseGestor(false));
            return;
        }

        setIsCourseGestor(false);
    }, [user, loading, allowedRoles, courseId]);

    const isAuthorized = user && (allowedRoles.includes(user.rol) || isCourseGestor === true);
    const isVerifying = loading || (user && !allowedRoles.includes(user.rol) && isCourseGestor === null);

    useEffect(() => {
        if (loading) return;

        // 1. Si no hay usuario autenticado, redirigir a /auth
        if (!user || status === 'UNAUTHENTICATED') {
            const currentPath = window.location.pathname + window.location.search;
            window.location.replace(`/auth?redirect=${encodeURIComponent(currentPath)}`);
            return;
        }

        // 2. Si ya terminó de verificar y no está autorizado, redirigir a su portal
        if (isCourseGestor === false && !allowedRoles.includes(user.rol)) {
            console.warn(`Acceso no autorizado: Rol ${user.rol} intentó acceder a ruta para ${allowedRoles.join(', ')}`);
            window.location.replace(getHomeRouteByRole(user.rol));
        }
    }, [user, status, loading, allowedRoles, isCourseGestor]);

    // Mientras se verifica la sesión inicial o los permisos de ayudante
    if (isVerifying || !isAuthorized) {
        return (
            <div className="w-full h-full min-h-[60vh] flex flex-col items-center justify-center gap-3">
                <div className="w-8 h-8 border-3 border-primary/20 border-t-primary rounded-full animate-spin" />
                <span className="text-xs font-semibold text-neutral/70">Verificando permisos de acceso...</span>
            </div>
        );
    }

    return <>{children}</>;
};
