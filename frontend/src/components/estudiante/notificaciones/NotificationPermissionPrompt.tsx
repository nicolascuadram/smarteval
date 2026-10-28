import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../hooks/useAuth';
import { PushNotificationService } from '../../../services/PushNotificationService';
import { feedback } from '../../../utils/feedback';
import { BellIcon, XIcon, CircleCheckIcon } from '../../icons/react/Icons';

export const NotificationPermissionPrompt: React.FC = () => {
    const { user, profile } = useAuth();
    const [isVisible, setIsVisible] = useState(false);
    const [loading, setLoading] = useState(false);
    const [isIosNonStandalone, setIsIosNonStandalone] = useState(false);

    useEffect(() => {
        if (typeof window === 'undefined') return;

        // 1. Verificar si ya fue descartado en esta sesión de navegación
        const isDismissed = sessionStorage.getItem('smarteval_push_dismissed') === 'true';
        if (isDismissed) return;

        // 2. Solo para estudiantes autenticados
        const isEstudiante = profile?.rol === 'ESTUDIANTE' || (!profile && user);
        if (!user || !isEstudiante) return;

        // 3. Comprobar soporte y estado de permiso
        const permission = PushNotificationService.getPermissionState();
        if (permission !== 'default') return;

        // 4. Detección amigable de entorno iOS
        const isIos =
            /iPad|iPhone|iPod/.test(navigator.userAgent) ||
            (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const isStandalone =
            window.matchMedia('(display-mode: standalone)').matches ||
            (window.navigator as unknown as { standalone?: boolean }).standalone === true;

        if (isIos && !isStandalone) {
            setIsIosNonStandalone(true);
            setIsVisible(true);
            return;
        }

        if (PushNotificationService.isSupported()) {
            setIsVisible(true);
        }
    }, [user, profile]);

    const handleDismiss = () => {
        if (typeof window !== 'undefined') {
            sessionStorage.setItem('smarteval_push_dismissed', 'true');
        }
        setIsVisible(false);
    };

    const handleSubscribe = async () => {
        setLoading(true);
        try {
            const success = await PushNotificationService.subscribeUser();
            if (success) {
                feedback.success(
                    '¡Notificaciones activadas!',
                    'Recibirás alertas en este dispositivo cuando tus docentes liberen pautas o material.'
                );
                setIsVisible(false);
            } else {
                const currentPerm = PushNotificationService.getPermissionState();
                if (currentPerm === 'denied') {
                    feedback.info(
                        'Permiso bloqueado',
                        'Las notificaciones están bloqueadas en tu navegador. Puedes habilitarlas desde la configuración del sitio.'
                    );
                }
                handleDismiss();
            }
        } catch (err) {
            console.error('[NotificationPermissionPrompt] Error:', err);
            handleDismiss();
        } finally {
            setLoading(false);
        }
    };

    if (!isVisible) return null;

    return (
        <aside
            aria-label="Aviso para activar notificaciones"
            className="w-full bg-linear-to-r from-primary/10 via-secondary/30 to-primary/5 border border-primary/25 rounded-2xl p-4 sm:p-5 shadow-xs transition-all duration-300 animate-in fade-in slide-in-from-top-3 relative overflow-hidden"
        >
            <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                    <BellIcon size={20} />
                </div>

                <div className="flex-1 min-w-0 pr-6">
                    <h3 className="text-sm font-bold text-heading">
                        ¿Deseas recibir avisos de tus evaluaciones?
                    </h3>
                    <p className="text-xs text-neutral mt-1 leading-relaxed">
                        {isIosNonStandalone ? (
                            <span>
                                En iPhone/iPad: Para recibir avisos de pautas y material, pulsa el botón{' '}
                                <strong className="text-heading">Compartir</strong> de Safari y selecciona{' '}
                                <strong className="text-heading">"Añadir a pantalla de inicio"</strong>.
                            </span>
                        ) : (
                            <span>
                                Entérate al instante cuando el docente libere pautas de corrección, soluciones o nuevo
                                material de cátedra.
                            </span>
                        )}
                    </p>

                    {!isIosNonStandalone && (
                        <div className="flex flex-wrap items-center gap-2.5 mt-3">
                            <button
                                type="button"
                                onClick={handleSubscribe}
                                disabled={loading}
                                className="btn btn-primary btn-sm py-1.5 px-3.5 rounded-xl text-xs font-bold shadow-xs cursor-pointer inline-flex items-center gap-1.5 active:scale-98"
                            >
                                <CircleCheckIcon size={14} />
                                <span>{loading ? 'Activando...' : 'Activar Notificaciones'}</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleDismiss}
                                disabled={loading}
                                className="text-xs font-semibold text-neutral hover:text-heading px-2.5 py-1.5 rounded-lg hover:bg-black/5 transition-colors cursor-pointer"
                            >
                                Ahora no
                            </button>
                        </div>
                    )}
                </div>

                <button
                    type="button"
                    onClick={handleDismiss}
                    className="absolute top-3 right-3 p-1.5 rounded-lg text-neutral hover:text-heading hover:bg-black/5 transition-colors cursor-pointer"
                    aria-label="Cerrar aviso"
                    title="Cerrar aviso"
                >
                    <XIcon size={15} />
                </button>
            </div>
        </aside>
    );
};
