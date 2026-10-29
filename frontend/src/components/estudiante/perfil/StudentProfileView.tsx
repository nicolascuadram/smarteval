import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../hooks/useAuth';
import { GestorService } from '../../../services/GestorService';
import {
    MailIcon,
    ShieldCheckIcon,
    SmartphoneIcon,
    LogOutIcon,
    CircleCheckIcon,
    ArrowRightIcon,
    BellIcon,
    BellOffIcon,
    AlertCircleIcon,
} from '../../icons/react/Icons';
import { PushNotificationService } from '../../../services/PushNotificationService';

export const StudentProfileView: React.FC = () => {
    const { user, signOut, loading: authLoading } = useAuth();
    const [isPwa, setIsPwa] = useState(false);
    const [pwaInstallPrompt, setPwaInstallPrompt] = useState<any>(null);
    const [ayudantiasCount, setAyudantiasCount] = useState(0);
    const [isSigningOut, setIsSigningOut] = useState(false);
    const [isMounted, setIsMounted] = useState(false);

    // Estados para Notificaciones Push Web
    const [pushSupported, setPushSupported] = useState(false);
    const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>('default');
    const [isPushSubscribed, setIsPushSubscribed] = useState(false);
    const [pushLoading, setPushLoading] = useState(false);
    const [pushFeedback, setPushFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

    useEffect(() => {
        setIsMounted(true);
        if (typeof window !== 'undefined') {
            const isStandalone =
                window.matchMedia('(display-mode: standalone)').matches ||
                (window.navigator as any).standalone === true;
            setIsPwa(!!isStandalone);

            if ((window as any).__deferredPwaPrompt) {
                setPwaInstallPrompt((window as any).__deferredPwaPrompt);
            }

            const handlePromptAvailable = (e: any) => {
                setPwaInstallPrompt(e.detail || (window as any).__deferredPwaPrompt);
            };

            const handleAppInstalled = () => {
                setIsPwa(true);
                setPwaInstallPrompt(null);
            };

            window.addEventListener('pwa-prompt-available', handlePromptAvailable);
            window.addEventListener('pwa-installed', handleAppInstalled);

            return () => {
                window.removeEventListener('pwa-prompt-available', handlePromptAvailable);
                window.removeEventListener('pwa-installed', handleAppInstalled);
            };
        }
    }, []);

    useEffect(() => {
        if (!user?.id) return;
        GestorService.getAyudantiasByStudent(user.id)
            .then((list) => setAyudantiasCount(list.length))
            .catch(() => {});
    }, [user?.id]);

    useEffect(() => {
        const checkPush = async () => {
            const supported = PushNotificationService.isSupported();
            setPushSupported(supported);
            if (!supported) {
                setPushPermission('unsupported');
                return;
            }

            const perm = PushNotificationService.getPermissionState();
            setPushPermission(perm);

            try {
                const sub = await PushNotificationService.isSubscribed();
                setIsPushSubscribed(sub);
            } catch (err) {
                console.error('Error al consultar estado de push en perfil:', err);
            }
        };

        checkPush();
    }, []);

    const handleTogglePush = async () => {
        if (pushLoading) return;
        setPushLoading(true);
        setPushFeedback(null);

        try {
            if (isPushSubscribed) {
                const ok = await PushNotificationService.unsubscribeUser();
                if (ok) {
                    setIsPushSubscribed(false);
                    setPushFeedback({
                        type: 'success',
                        message: 'Notificaciones push desactivadas en este navegador.',
                    });
                } else {
                    setPushFeedback({
                        type: 'error',
                        message: 'No fue posible desactivar las notificaciones. Intenta nuevamente.',
                    });
                }
            } else {
                const sub = await PushNotificationService.subscribeUser();
                const perm = PushNotificationService.getPermissionState();
                setPushPermission(perm);

                if (sub) {
                    setIsPushSubscribed(true);
                    setPushFeedback({
                        type: 'success',
                        message: '¡Notificaciones push activadas exitosamente en este dispositivo!',
                    });
                } else {
                    const detailedError = PushNotificationService.getLastError();
                    if (perm === 'denied') {
                        setPushFeedback({
                            type: 'error',
                            message:
                                detailedError ||
                                'El permiso fue bloqueado en tu navegador. Puedes desbloquearlo haciendo clic en el icono del candado en la barra de direcciones.',
                        });
                    } else {
                        setPushFeedback({
                            type: 'error',
                            message:
                                detailedError ||
                                'No fue posible completar la suscripción. Asegúrate de permitir las notificaciones cuando el navegador lo solicite.',
                        });
                    }
                }
            }
        } catch (err: any) {
            setPushFeedback({
                type: 'error',
                message: err.message || 'Ocurrió un error inesperado al gestionar las notificaciones.',
            });
        } finally {
            setPushLoading(false);
        }
    };

    const handleInstallPwa = async () => {
        if (!pwaInstallPrompt) return;
        try {
            await pwaInstallPrompt.prompt();
            const { outcome } = await pwaInstallPrompt.userChoice;
            if (outcome === 'accepted') {
                setIsPwa(true);
                setPwaInstallPrompt(null);
            }
        } catch (err) {
            console.error('Error al solicitar instalación PWA:', err);
        }
    };

    const handleSignOut = async () => {
        if (isSigningOut) return;
        setIsSigningOut(true);
        try {
            await signOut();
            window.location.replace('/auth');
        } catch (err) {
            console.error('Error al cerrar sesión:', err);
            setIsSigningOut(false);
        }
    };

    if (!isMounted || authLoading || !user) {
        return (
            <div className="flex flex-col gap-4 animate-pulse">
                <div className="h-32 w-full bg-gray-200 rounded-3xl" />
                <div className="h-44 w-full bg-gray-200 rounded-3xl" />
            </div>
        );
    }

    const fullName = user.nombre_completo || (user as any).nombre || 'Estudiante';
    const initials = fullName
        .split(' ')
        .map((n: string) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();

    const isAyudante = ayudantiasCount > 0;

    return (
        <div className="flex flex-col gap-6">
            {/* Tarjeta Principal de Cuenta */}
            <section className="bg-white border border-border rounded-2xl p-6 sm:p-7 shadow-2xs flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
                {/* Avatar */}
                <div className="w-20 h-20 rounded-full bg-primary text-white flex items-center justify-center text-2xl font-black tracking-tight shadow-md ring-4 ring-secondary/50 shrink-0">
                    {initials}
                </div>

                <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-secondary/60 text-primary">
                            Estudiante
                        </span>
                        {isAyudante && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                                <ShieldCheckIcon size={13} />
                                Ayudante ({ayudantiasCount})
                            </span>
                        )}
                    </div>

                    <h1 className="text-xl sm:text-2xl font-black text-heading tracking-tight truncate">
                        {fullName}
                    </h1>

                    <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs text-neutral">
                        <MailIcon size={14} className="text-placeholder" />
                        <span className="font-mono text-body">{user.correo}</span>
                    </div>

                    <p className="text-xs text-neutral mt-1">
                        Cuenta institucional validada por la Universidad de Talca.
                    </p>
                </div>
            </section>

            {/* Tarjeta de Aplicación Móvil (PWA) */}
            <section className="bg-white border border-border rounded-2xl p-6 shadow-2xs flex flex-col gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-secondary/50 text-primary flex items-center justify-center shrink-0">
                        <SmartphoneIcon size={22} />
                    </div>
                    <div className="flex flex-col">
                        <h2 className="text-base font-bold text-heading">
                            Aplicación Móvil (PWA)
                        </h2>
                        <p className="text-xs text-neutral">
                            Instala SmartEval en tu teléfono para abrir evaluaciones y material sin escribir la URL.
                        </p>
                    </div>
                </div>

                <div className="p-4 rounded-2xl bg-tertiary/60 border border-border/60 flex flex-col gap-2.5">
                    {isPwa ? (
                        <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
                            <CircleCheckIcon size={16} className="text-emerald-600 shrink-0" />
                            <span>Aplicación instalada y funcionando en modo nativo.</span>
                        </div>
                    ) : pwaInstallPrompt ? (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <span className="text-xs text-neutral leading-relaxed">
                                Puedes agregar SmartEval como icono en tu pantalla de inicio con 1 toque.
                            </span>
                            <button
                                type="button"
                                onClick={handleInstallPwa}
                                className="btn btn-primary btn-sm flex items-center justify-center gap-1.5 py-2 px-4 rounded-xl text-xs font-bold shrink-0 shadow-xs"
                            >
                                <SmartphoneIcon size={15} />
                                <span>Instalar en el Teléfono</span>
                            </button>
                        </div>
                    ) : (
                        <div className="text-xs text-neutral leading-relaxed flex flex-col gap-1">
                            <span className="font-semibold text-heading">
                                ¿Cómo instalar en tu dispositivo?
                            </span>
                            <span>
                                En iOS (Safari): Pulsa el botón <strong>Compartir</strong> y selecciona <strong>"Añadir a pantalla de inicio"</strong>.
                            </span>
                            <span>
                                En Android (Chrome): Pulsa el menú de <strong>tres puntos</strong> y selecciona <strong>"Instalar aplicación"</strong>.
                            </span>
                        </div>
                    )}
                </div>
            </section>

            {/* Tarjeta de Notificaciones Push Web */}
            <section className="bg-white border border-border rounded-2xl p-6 shadow-2xs flex flex-col gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                        {isPushSubscribed ? <BellIcon size={22} /> : <BellOffIcon size={22} />}
                    </div>
                    <div className="flex flex-col">
                        <div className="flex items-center gap-2">
                            <h2 className="text-base font-bold text-heading">
                                Notificaciones Push Web
                            </h2>
                            {isPushSubscribed && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    Activas
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-neutral">
                            Recibe avisos inmediatos en este dispositivo cuando se publiquen evaluaciones, notas o material.
                        </p>
                    </div>
                </div>

                {pushFeedback && (
                    <div
                        className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
                            pushFeedback.type === 'success'
                                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                                : 'bg-red-50 text-red-900 border-red-200'
                        }`}
                    >
                        {pushFeedback.type === 'success' ? (
                            <CircleCheckIcon size={16} className="text-emerald-600 shrink-0" />
                        ) : (
                            <AlertCircleIcon size={16} className="text-red-600 shrink-0" />
                        )}
                        <span>{pushFeedback.message}</span>
                    </div>
                )}

                <div className="p-4 rounded-2xl bg-tertiary/60 border border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    {!pushSupported ? (
                        <div className="flex items-start sm:items-center gap-2.5 text-xs text-neutral">
                            <AlertCircleIcon size={16} className="text-amber-500 shrink-0 mt-0.5 sm:mt-0" />
                            <span>
                                Tu navegador actual no soporta Web Push Notifications de forma nativa. Si estás en iOS, añade la web a la pantalla de inicio para habilitar soporte.
                            </span>
                        </div>
                    ) : pushPermission === 'denied' ? (
                        <div className="flex items-start sm:items-center gap-2.5 text-xs text-amber-900">
                            <AlertCircleIcon size={16} className="text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
                            <span>
                                Las notificaciones están <strong>bloqueadas</strong> por el navegador. Modifica los permisos del sitio desde la barra de direcciones para recibirlas.
                            </span>
                        </div>
                    ) : isPushSubscribed ? (
                        <>
                            <div className="flex flex-col gap-0.5 text-xs">
                                <span className="font-semibold text-heading flex items-center gap-1.5">
                                    <CircleCheckIcon size={14} className="text-emerald-600" />
                                    Suscripción activa en este navegador
                                </span>
                                <span className="text-neutral">
                                    El service worker recibirá notificaciones incluso con la pestaña cerrada.
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={handleTogglePush}
                                disabled={pushLoading}
                                className="btn btn-secondary text-neutral hover:text-error hover:border-error/40 btn-sm py-2 px-3.5 rounded-xl text-xs font-semibold shrink-0 transition-colors cursor-pointer"
                            >
                                {pushLoading ? 'Procesando...' : 'Desactivar Notificaciones'}
                            </button>
                        </>
                    ) : (
                        <>
                            <div className="flex flex-col gap-0.5 text-xs">
                                <span className="font-semibold text-heading">
                                    No estás suscrito en este dispositivo
                                </span>
                                <span className="text-neutral">
                                    Activa las notificaciones para mantenerte al día con tus asignaturas sin revisar la plataforma manualmente.
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={handleTogglePush}
                                disabled={pushLoading}
                                className="btn btn-primary btn-sm flex items-center justify-center gap-1.5 py-2 px-4 rounded-xl text-xs font-bold shrink-0 shadow-xs cursor-pointer"
                            >
                                <BellIcon size={15} />
                                <span>{pushLoading ? 'Activando...' : 'Activar Notificaciones'}</span>
                            </button>
                        </>
                    )}
                </div>
            </section>

            {/* Panel Dedicado de Ayudantía (Solo si el estudiante tiene rol de ayudante activo) */}
            {isAyudante && (
                <section className="bg-indigo-50/70 border border-indigo-200/80 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                            <ShieldCheckIcon size={20} />
                        </div>
                        <div className="flex flex-col">
                            <h3 className="text-sm font-bold text-heading">
                                Espacio de Ayudantía Docente
                            </h3>
                            <p className="text-xs text-neutral">
                                Accede al espacio de trabajo para administrar material en cursos asignados.
                            </p>
                        </div>
                    </div>
                    <a
                        href="/docente"
                        className="btn btn-primary bg-indigo-600 hover:bg-indigo-700 min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 self-stretch sm:self-auto text-white no-underline shadow-xs"
                    >
                        <span>Ir al Panel Docente</span>
                        <ArrowRightIcon size={14} />
                    </a>
                </section>
            )}

            {/* Panel Dedicado: Sesión de Usuario */}
            <section className="bg-white border border-border rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-red-50 text-error flex items-center justify-center shrink-0">
                        <LogOutIcon size={20} />
                    </div>
                    <div className="flex flex-col">
                        <h3 className="text-sm sm:text-base font-bold text-heading">
                            Cerrar Sesión
                        </h3>
                        <p className="text-xs text-neutral">
                            Finaliza tu sesión en este dispositivo de forma segura.
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={isSigningOut}
                    className="btn btn-secondary border-error/30 text-error hover:bg-red-50 hover:text-red-700 hover:border-error/50 min-h-[44px] sm:min-h-[40px] px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shrink-0 self-stretch sm:self-auto transition-all shadow-2xs cursor-pointer active:scale-98"
                >
                    <LogOutIcon size={16} />
                    <span>{isSigningOut ? 'Cerrando sesión...' : 'Cerrar Sesión'}</span>
                </button>
            </section>

            <p className="text-[11px] text-center text-placeholder pt-1">
                SmartEval v1.0 • Universidad de Talca
            </p>
        </div>
    );
};
