import React, { useState, useEffect, useRef } from 'react';
import { AuthService } from '@services/access/AuthService';
import { loadUserProfile } from '@core/stores/authStore';
import { getHomeRouteByRole } from '@core/utils/auth-helpers';
import {
    CircleCheckIcon,
    AlertCircleIcon,
    RotateCwIcon,
    LogInIcon,
    ShieldAlertIcon,
} from '@components/icons/react/Icons';

type CallbackStatus = 'verifying' | 'success' | 'unauthorized_domain' | 'error';

export const AuthCallbackView: React.FC = () => {
    const [status, setStatus] = useState<CallbackStatus>('verifying');
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const hasProcessedSession = useRef(false);

    useEffect(() => {
        let isMounted = true;
        let unsubscribeAuth: (() => void) | null = null;
        let redirectTimer: ReturnType<typeof setTimeout> | null = null;

        const processUser = async (user: { email?: string; [key: string]: any }) => {
            if (hasProcessedSession.current) return;
            hasProcessedSession.current = true;

            const email = user?.email?.toLowerCase().trim() || '';
            const isDomainValid = email.endsWith('@utalca.cl') || email.endsWith('@alumnos.utalca.cl');

            if (!isDomainValid) {
                try {
                    await AuthService.signOut();
                } catch (err) {
                    console.error('Error cerrando sesión no autorizada:', err);
                }

                if (isMounted) {
                    setStatus('unauthorized_domain');
                    setErrorMessage(
                        'Acceso denegado: Únicamente se permite el acceso a cuentas institucionales de la Universidad de Talca (@utalca.cl o @alumnos.utalca.cl).'
                    );
                }
                return;
            }

            if (email.endsWith('@utalca.cl')) {
                const isAutorizado = await AuthService.isDocenteAutorizado(email);
                if (!isAutorizado) {
                    try {
                        await AuthService.signOut();
                    } catch (err) {
                        console.error('Error cerrando sesión no autorizada:', err);
                    }

                    if (isMounted) {
                        setStatus('unauthorized_domain');
                        setErrorMessage(
                            'Acceso denegado: Tu correo institucional (@utalca.cl) no se encuentra autorizado en la lista blanca de docentes. Solicita acceso al administrador de SmartEval.'
                        );
                    }
                    return;
                }
            }

            if (isMounted) {
                setStatus('success');
            }

            let destination = '/estudiante';
            try {
                const profile = await loadUserProfile(true);
                destination = getHomeRouteByRole(profile?.rol || 'ESTUDIANTE');
            } catch (err) {
                console.error('Error cargando perfil tras login institucional:', err);
            }

            redirectTimer = setTimeout(() => {
                window.location.replace(destination);
            }, 1500);
        };

        const handleAuthCallback = async () => {
            if (typeof window === 'undefined') return;

            // 1. Inspeccionar parámetros de error en la query string o hash
            const hash = window.location.hash.replace(/^#/, '');
            const search = window.location.search;
            const hashParams = new URLSearchParams(hash);
            const searchParams = new URLSearchParams(search);

            const error = searchParams.get('error') || hashParams.get('error');
            const errorDescription =
                searchParams.get('error_description') || hashParams.get('error_description');

            if (error || errorDescription) {
                if (isMounted) {
                    setStatus('error');
                    setErrorMessage(
                        errorDescription
                            ? decodeURIComponent(errorDescription.replace(/\+/g, ' '))
                            : 'Error durante la autenticación con Microsoft o solicitud cancelada.'
                    );
                }
                return;
            }

            // 2. Si viene código de autorización PKCE, intercambiarlo por sesión
            if (searchParams.has('code')) {
                try {
                    const data = await AuthService.exchangeCodeForSession(
                        searchParams.get('code')!
                    );
                    if (data?.user) {
                        await processUser(data.user);
                        return;
                    }
                } catch {
                    // Si ya se intercambió o falla, continuar con getSession
                }
            }

            // 3. Suscribirse a cambios del estado de autenticación (procesa tokens en hash)
            const {
                data: { subscription },
            } = AuthService.onAuthStateChange(async (event, session) => {
                if (!isMounted) return;
                if ((event === 'SIGNED_IN' || event === 'USER_UPDATED' || session) && session?.user) {
                    await processUser(session.user);
                }
            });
            unsubscribeAuth = () => subscription.unsubscribe();

            // 4. Verificar si ya existe una sesión activa
            try {
                const session = await AuthService.getSession();

                if (session?.user) {
                    await processUser(session.user);
                    return;
                }
            } catch {
                // Continuar esperando a onAuthStateChange o timeout
            }

            // 5. Timeout de seguridad si no se resuelve la sesión en 4 segundos
            const fallbackTimer = setTimeout(() => {
                if (isMounted && !hasProcessedSession.current) {
                    setStatus('error');
                    setErrorMessage(
                        'No se pudo verificar la sesión institucional o la solicitud ha expirado. Por favor intenta iniciar sesión nuevamente.'
                    );
                }
            }, 4000);

            return () => clearTimeout(fallbackTimer);
        };

        const cleanupFallback = handleAuthCallback();

        return () => {
            isMounted = false;
            if (unsubscribeAuth) unsubscribeAuth();
            if (redirectTimer) clearTimeout(redirectTimer);
            cleanupFallback.then((clear) => clear && clear());
        };
    }, []);

    return (
        <div className="w-full max-w-md bg-surface border border-border rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col items-center text-center gap-6">
            {status === 'verifying' && (
                <>
                    <div className="w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                        <RotateCwIcon size={32} className="animate-spin" />
                    </div>
                    <div className="flex flex-col gap-2">
                        <h2 className="text-xl font-bold text-heading">
                            Verificando autenticación institucional...
                        </h2>
                        <p className="text-sm text-neutral">
                            Estamos validando tus credenciales con Microsoft y la Universidad de Talca. Por favor espera un momento.
                        </p>
                    </div>
                </>
            )}

            {status === 'success' && (
                <>
                    <div className="w-16 h-16 rounded-full bg-success-bg text-success flex items-center justify-center">
                        <CircleCheckIcon size={36} />
                    </div>
                    <div className="flex flex-col gap-2">
                        <h2 className="text-xl font-bold text-heading">
                            ¡Autenticación exitosa!
                        </h2>
                        <p className="text-sm text-neutral">
                            Sesión iniciada correctamente. Redirigiendo a tu portal institucional...
                        </p>
                    </div>
                    <div className="w-full bg-success-bg text-success text-xs rounded-lg p-3 border border-success-border">
                        Redirigiendo a tu portal en unos instantes...
                    </div>
                </>
            )}

            {status === 'unauthorized_domain' && (
                <>
                    <div className="w-16 h-16 rounded-full bg-error-bg text-error flex items-center justify-center">
                        <ShieldAlertIcon size={36} />
                    </div>
                    <div className="flex flex-col gap-2">
                        <h2 className="text-xl font-bold text-heading">
                            Acceso denegado
                        </h2>
                        <p className="text-sm text-neutral text-balance">
                            {errorMessage ||
                                'Acceso denegado: Únicamente se permite el acceso a cuentas institucionales de la Universidad de Talca (@utalca.cl o @alumnos.utalca.cl).'}
                        </p>
                    </div>
                    <div className="w-full bg-warning-bg text-warning text-xs rounded-lg p-3 border border-warning-border text-start">
                        Por motivos de seguridad, solo los correos corporativos o de estudiante oficiales de la UTalca pueden acceder a la plataforma.
                    </div>
                    <div className="w-full pt-2">
                        <a
                            href="/auth?error=unauthorized_domain"
                            className="btn btn-primary w-full inline-flex items-center justify-center gap-2 text-sm"
                        >
                            <LogInIcon size={16} />
                            Volver al inicio de sesión
                        </a>
                    </div>
                </>
            )}

            {status === 'error' && (
                <>
                    <div className="w-16 h-16 rounded-full bg-warning-bg text-warning flex items-center justify-center">
                        <AlertCircleIcon size={36} />
                    </div>
                    <div className="flex flex-col gap-2">
                        <h2 className="text-xl font-bold text-heading">
                            Error de autenticación
                        </h2>
                        <p className="text-sm text-neutral text-balance">
                            {errorMessage ||
                                'Ocurrió un error al procesar el inicio de sesión con Microsoft.'}
                        </p>
                    </div>
                    <div className="w-full pt-2">
                        <a
                            href="/auth"
                            className="btn btn-primary w-full inline-flex items-center justify-center gap-2 text-sm"
                        >
                            <LogInIcon size={16} />
                            Volver al inicio de sesión
                        </a>
                    </div>
                </>
            )}
        </div>
    );
};

export default AuthCallbackView;
