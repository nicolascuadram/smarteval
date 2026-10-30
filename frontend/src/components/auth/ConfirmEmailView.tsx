import React, { useState, useEffect, useRef } from 'react';
import { AuthService } from '@services/access/AuthService';
import { loadUserProfile } from '@core/stores/authStore';
import { getHomeRouteByRole } from '@core/utils/auth-helpers';
import { CircleCheckIcon, AlertCircleIcon, RotateCwIcon, LogInIcon } from '@components/icons/react/Icons';

type ConfirmStatus = 'verifying' | 'success' | 'error';

export const ConfirmEmailView: React.FC = () => {
    const [status, setStatus] = useState<ConfirmStatus>('verifying');
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const hasHandledSuccess = useRef(false);

    useEffect(() => {
        let isMounted = true;
        let unsubscribeAuth: (() => void) | null = null;
        let timer: ReturnType<typeof setTimeout> | null = null;

        const triggerSuccess = async () => {
            if (hasHandledSuccess.current) return;
            hasHandledSuccess.current = true;

            if (isMounted) {
                setStatus('success');
            }

            let destination = '/estudiante';
            try {
                const profile = await loadUserProfile(true);
                destination = getHomeRouteByRole(profile?.rol || 'ESTUDIANTE');
            } catch (e) {
                console.error('Error cargando perfil de usuario tras confirmación:', e);
            }

            setTimeout(() => {
                window.location.replace(destination);
            }, 2000);
        };

        const verifyConfirmation = async () => {
            if (typeof window === 'undefined') return;

            // 1. Detectar si Supabase envió parámetros de error en hash o search
            const hash = window.location.hash.replace(/^#/, '');
            const search = window.location.search;
            const hashParams = new URLSearchParams(hash);
            const searchParams = new URLSearchParams(search);

            const hasError = hashParams.get('error') || searchParams.get('error');
            const errorDescription = hashParams.get('error_description') || searchParams.get('error_description');

            if (hasError || errorDescription) {
                if (isMounted) {
                    setStatus('error');
                    setErrorMessage(
                        errorDescription
                            ? decodeURIComponent(errorDescription.replace(/\+/g, ' '))
                            : 'Enlace de activación inválido o expirado'
                    );
                }
                return;
            }

            // 2. Suscribirse a cambios en la sesión de Supabase Auth
            const { data: { subscription } } = AuthService.onAuthStateChange(async (event, session) => {
                if (!isMounted) return;
                if (event === 'SIGNED_IN' || event === 'USER_UPDATED' || session) {
                    await triggerSuccess();
                }
            });
            unsubscribeAuth = () => subscription.unsubscribe();

            // 3. Revisar si ya existe sesión activa en el cliente
            try {
                const session = await AuthService.getSession();
                if (!isMounted) return;

                if (session) {
                    await triggerSuccess();
                    return;
                }

                const hasTokenInHash = hash.includes('access_token') || hash.includes('type=signup') || hash.includes('type=email_change');
                const hasCodeInSearch = searchParams.has('code');

                if (!hasTokenInHash && !hasCodeInSearch) {
                    setStatus('error');
                    setErrorMessage('Enlace de activación inválido o expirado');
                }
            } catch {
                if (isMounted) {
                    setStatus('error');
                    setErrorMessage('Enlace de activación inválido o expirado');
                }
            }

            // 4. Temporizador de seguridad (3s): si no se validó la sesión, pasar a error
            timer = setTimeout(() => {
                if (isMounted && !hasHandledSuccess.current) {
                    setStatus((current) => (current === 'verifying' ? 'error' : current));
                    setErrorMessage((prev) => prev || 'Enlace de activación inválido o expirado');
                }
            }, 3000);
        };

        verifyConfirmation();

        return () => {
            isMounted = false;
            if (unsubscribeAuth) unsubscribeAuth();
            if (timer) clearTimeout(timer);
        };
    }, []);

    return (
        <div className="w-full max-w-md bg-white border border-border rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col items-center text-center gap-6">
            {status === 'verifying' && (
                <>
                    <div className="w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                        <RotateCwIcon size={32} className="animate-spin" />
                    </div>
                    <div className="flex flex-col gap-2">
                        <h2 className="text-xl font-bold text-heading">
                            Verificando tu cuenta...
                        </h2>
                        <p className="text-sm text-neutral">
                            Estamos validando tu enlace de activación. Por favor espera un momento.
                        </p>
                    </div>
                </>
            )}

            {status === 'success' && (
                <>
                    <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                        <CircleCheckIcon size={36} />
                    </div>
                    <div className="flex flex-col gap-2">
                        <h2 className="text-xl font-bold text-heading">
                            ¡Cuenta verificada con éxito!
                        </h2>
                        <p className="text-sm text-neutral">
                            Tu correo institucional ha sido confirmado correctamente. Te estamos redirigiendo a tu portal de estudiante...
                        </p>
                    </div>
                    <div className="w-full bg-emerald-50 text-emerald-800 text-xs rounded-lg p-3 border border-emerald-200">
                        Redirigiendo a tu portal en unos instantes...
                    </div>
                </>
            )}

            {status === 'error' && (
                <>
                    <div className="w-16 h-16 rounded-full bg-red-50 text-error flex items-center justify-center">
                        <AlertCircleIcon size={36} />
                    </div>
                    <div className="flex flex-col gap-2">
                        <h2 className="text-xl font-bold text-heading">
                            Enlace de activación inválido o expirado
                        </h2>
                        <p className="text-sm text-neutral">
                            {errorMessage || 'El enlace de confirmación no es válido o ha expirado. Por favor solicita un nuevo correo de activación desde el inicio de sesión.'}
                        </p>
                    </div>
                    <div className="w-full pt-2">
                        <a
                            href="/auth"
                            className="btn btn-primary w-full inline-flex items-center justify-center gap-2 text-sm"
                        >
                            <LogInIcon size={16} />
                            Ir al inicio de sesión
                        </a>
                    </div>
                </>
            )}
        </div>
    );
};
