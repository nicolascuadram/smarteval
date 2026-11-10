import React, { useEffect, useState } from 'react';
import { useAuth } from '@core/hooks/useAuth';
import { getHomeRouteByRole } from '@core/utils/auth-helpers';
import { supabase } from '@core/utils/supabase';
import type { RolUsuario } from '@core/types/database.types';

interface AuthGuardProps {
    allowedRoles: RolUsuario[];
    courseId?: string;
    children?: React.ReactNode;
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

    useEffect(() => {
        if (loading) return;

        // 1. Si no hay usuario autenticado, redirigir a /auth
        if (!user || status === 'UNAUTHENTICATED') {
            const currentPath = window.location.pathname + window.location.search;
            window.location.replace(`/auth?redirect=${encodeURIComponent(currentPath)}`);
            return;
        }

        // 2. Gating de Onboarding para Administrador con cambio obligatorio de contraseña
        if (user.rol === 'ADMIN') {
            const isOnboardingPath = window.location.pathname.startsWith('/admin/onboarding');
            if (user.requiere_cambio_clave && !isOnboardingPath) {
                window.location.replace('/admin/onboarding');
                return;
            }
            if (!user.requiere_cambio_clave && isOnboardingPath) {
                window.location.replace('/admin/docentes');
                return;
            }
        }

        // 3. Si ya terminó de verificar y no está autorizado, redirigir a su portal
        if (isCourseGestor === false && !allowedRoles.includes(user.rol)) {
            console.warn(`Acceso no autorizado: Rol ${user.rol} intentó acceder a ruta para ${allowedRoles.join(', ')}`);
            window.location.replace(getHomeRouteByRole(user.rol));
        }
    }, [user, status, loading, allowedRoles, isCourseGestor]);

    // Durante SSR, siempre renderizar children (o null si es componente independiente)
    // para concordar 100% con la hidratación de Astro ClientRouter
    if (typeof window === 'undefined') {
        return children ? <>{children}</> : null;
    }

    const isRedirectingAdmin = 
        typeof window !== 'undefined' && 
        user?.rol === 'ADMIN' && 
        Boolean(
            (user.requiere_cambio_clave && !window.location.pathname.startsWith('/admin/onboarding')) ||
            (!user.requiere_cambio_clave && window.location.pathname.startsWith('/admin/onboarding'))
        );

    // Si el usuario no está autenticado, no tiene permisos o está siendo redirigido por onboarding, mostrar pantalla de redirección
    if (status === 'UNAUTHENTICATED' || isRedirectingAdmin || (isCourseGestor === false && user && !allowedRoles.includes(user.rol))) {
        return (
            <div className="fixed inset-0 z-50 bg-background flex flex-col items-center justify-center gap-3">
                <div className="w-8 h-8 border-3 border-primary/20 border-t-primary rounded-full animate-spin" />
                <span className="text-xs font-semibold text-neutral/70">Redirigiendo...</span>
            </div>
        );
    }

    // Mientras se verifican permisos específicos de ayudante en base de datos
    if (user && !allowedRoles.includes(user.rol) && isCourseGestor === null) {
        return (
            <div className="fixed inset-0 z-50 bg-background flex flex-col items-center justify-center gap-3">
                <div className="w-8 h-8 border-3 border-primary/20 border-t-primary rounded-full animate-spin" />
                <span className="text-xs font-semibold text-neutral/70">Verificando permisos de acceso...</span>
            </div>
        );
    }

    return children ? <>{children}</> : null;
};
