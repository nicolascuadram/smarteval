import { atom } from 'nanostores';
import { AuthService } from '../services/AuthService';
import { feedback } from '../utils/feedback';
import type { Usuario } from '../types/database.types';

export type AuthStatus = 'INITIALIZING' | 'AUTHENTICATED' | 'UNAUTHENTICATED';

// Átomos reactivos de estado de autenticación y perfil
export const $userProfile = atom<Usuario | null>(null);
export const $authStatus = atom<AuthStatus>('INITIALIZING');

// Variable en memoria para deduplicar peticiones concurrentes
let inFlightPromise: Promise<Usuario | null> | null = null;
let isIntentionalSignOut = false;
let hasInitializedListener = false;

/**
 * Inicializa la suscripción a eventos de Supabase Auth en el navegador.
 */
export const initAuthListener = () => {
    if (typeof window === 'undefined' || hasInitializedListener) return;
    hasInitializedListener = true;

    AuthService.onAuthStateChange(async (event, session) => {
        if (event === 'SIGNED_OUT') {
            const wasAuthenticated = $authStatus.get() === 'AUTHENTICATED';
            $userProfile.set(null);
            $authStatus.set('UNAUTHENTICATED');

            if (wasAuthenticated && !isIntentionalSignOut) {
                feedback.error(
                    'Sesión finalizada',
                    'Tu sesión ha expirado o se ha cerrado en otro dispositivo. Por favor ingresa nuevamente.'
                );
            }
            isIntentionalSignOut = false;
        } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
            if (session?.user) {
                await loadUserProfile(true);
            }
        }
    });
};

// Auto-inicializar escucha de eventos si estamos en el cliente
if (typeof window !== 'undefined') {
    initAuthListener();
}

/**
 * Carga o recupera el perfil del usuario autenticado.
 * Deduplica peticiones concurrentes y utiliza caché en memoria entre islas.
 *
 * @param force Forzar recarga desde Supabase ignorando la caché actual
 */
export const loadUserProfile = async (force: boolean = false): Promise<Usuario | null> => {
    if (typeof window === 'undefined') return null;

    // Si ya tenemos el perfil en caché y no se fuerza recarga, retornarlo inmediatamente
    const current = $userProfile.get();
    if (!force && current) {
        if ($authStatus.get() !== 'AUTHENTICATED') {
            $authStatus.set('AUTHENTICATED');
        }
        return current;
    }

    // Si ya existe una petición idéntica en vuelo, reutilizar la misma promesa
    if (inFlightPromise) {
        return inFlightPromise;
    }

    inFlightPromise = (async () => {
        try {
            const profile = await AuthService.getUserProfile();
            if (profile) {
                $userProfile.set(profile);
                $authStatus.set('AUTHENTICATED');
            } else {
                $userProfile.set(null);
                $authStatus.set('UNAUTHENTICATED');
            }
            return profile;
        } catch (error) {
            console.error('[authStore] Error al cargar perfil de usuario:', error);
            $userProfile.set(null);
            $authStatus.set('UNAUTHENTICATED');
            return null;
        } finally {
            inFlightPromise = null;
        }
    })();

    return inFlightPromise;
};

/**
 * Actualiza directamente el perfil en el store (ej. tras login o registro).
 */
export const setUserProfile = (user: Usuario | null) => {
    $userProfile.set(user);
    $authStatus.set(user ? 'AUTHENTICATED' : 'UNAUTHENTICATED');
};

/**
 * Invalida la caché y fuerza la recarga del perfil.
 */
export const refreshUserProfile = async (): Promise<Usuario | null> => {
    return loadUserProfile(true);
};

/**
 * Cierra la sesión activa de forma intencional y limpia el estado reactivo.
 */
export const signOutAction = async (): Promise<void> => {
    isIntentionalSignOut = true;
    try {
        await AuthService.signOut();
    } catch (error) {
        console.error('[authStore] Error en signOut:', error);
    } finally {
        $userProfile.set(null);
        $authStatus.set('UNAUTHENTICATED');
    }
};
