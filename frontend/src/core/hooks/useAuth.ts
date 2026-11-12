import { useEffect } from 'react';
import { useStore } from '@nanostores/react';
import {
    $userProfile,
    $authStatus,
    loadUserProfile,
    signOutAction,
    refreshUserProfile,
    setUserProfile,
    type AuthStatus,
} from '@core/stores/authStore';
import type { Usuario } from '@core/types/database.types';

export interface UseAuthReturn {
    user: Usuario | null;
    status: AuthStatus;
    loading: boolean;
    isAuthenticated: boolean;
    signOut: () => Promise<void>;
    refresh: () => Promise<Usuario | null>;
    setUser: (user: Usuario | null) => void;
}

/**
 * Hook de React para acceder reactivamente al perfil del usuario autenticado.
 * Garantiza cero peticiones duplicadas y persistencia en memoria entre navegaciones de Astro.
 */
export const useAuth = (): UseAuthReturn => {
    const user = useStore($userProfile);
    const status = useStore($authStatus);

    useEffect(() => {
        // Si el estado aún está en INITIALIZING y no hay usuario cargado, iniciar carga deduplicada
        if (status === 'INITIALIZING' && !user) {
            loadUserProfile();
        }
    }, [status, user]);

    return {
        user,
        status,
        loading: status === 'INITIALIZING',
        isAuthenticated: status === 'AUTHENTICATED' && !!user,
        signOut: signOutAction,
        refresh: refreshUserProfile,
        setUser: setUserProfile,
    };
};
