import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../hooks/useAuth';
import { GestorService } from '../../../services/GestorService';
import {
    CircleUserRoundIcon,
    MailIcon,
    ShieldCheckIcon,
    SmartphoneIcon,
    LogOutIcon,
    BookOpenIcon,
    CircleCheckIcon,
    ArrowRightIcon,
} from '../../icons/react/Icons';

export const StudentProfileView: React.FC = () => {
    const { user, signOut, loading: authLoading } = useAuth();
    const [isPwa, setIsPwa] = useState(false);
    const [pwaInstallPrompt, setPwaInstallPrompt] = useState<any>(null);
    const [ayudantiasCount, setAyudantiasCount] = useState(0);
    const [isSigningOut, setIsSigningOut] = useState(false);

    useEffect(() => {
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

    if (authLoading || !user) {
        return (
            <div className="flex flex-col gap-4 animate-pulse">
                <div className="h-32 w-full bg-gray-200 rounded-3xl" />
                <div className="h-44 w-full bg-gray-200 rounded-3xl" />
            </div>
        );
    }

    const fullName = user.nombre_completo || user.nombre || 'Estudiante';
    const initials = fullName
        .split(' ')
        .map((n) => n[0])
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

            {/* Accesos Rápidos de Navegación */}
            <section className="bg-white border border-border rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col gap-2">
                <h3 className="text-xs font-bold text-placeholder uppercase tracking-wider mb-1 px-1">
                    Navegación del Portal
                </h3>

                <a
                    href="/estudiante/cursos"
                    className="flex items-center justify-between p-3 rounded-2xl hover:bg-tertiary/70 transition-colors group text-body hover:text-heading no-underline"
                >
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                            <BookOpenIcon size={16} />
                        </div>
                        <div className="flex flex-col">
                            <span className="text-sm font-semibold text-heading">
                                Mis Cursos y Asignaturas
                            </span>
                            <span className="text-[11px] text-neutral">
                                Ver todas las materias donde tienes evaluaciones registradas
                            </span>
                        </div>
                    </div>
                    <ArrowRightIcon size={16} className="text-placeholder group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
                </a>

                {isAyudante && (
                    <a
                        href="/docente"
                        className="flex items-center justify-between p-3 rounded-2xl hover:bg-indigo-50/70 transition-colors group text-body hover:text-heading no-underline"
                    >
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                                <ShieldCheckIcon size={16} />
                            </div>
                            <div className="flex flex-col">
                                <span className="text-sm font-semibold text-heading">
                                    Panel de Gestión Docente (Ayudantía)
                                </span>
                                <span className="text-[11px] text-neutral">
                                    Acceder al espacio de trabajo para administrar material académico
                                </span>
                            </div>
                        </div>
                        <ArrowRightIcon size={16} className="text-placeholder group-hover:text-indigo-700 group-hover:translate-x-0.5 transition-all" />
                    </a>
                )}
            </section>

            {/* Cierre de Sesión Seguro */}
            <section className="flex flex-col gap-2 pt-2">
                <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={isSigningOut}
                    className="w-full bg-white hover:bg-red-50 border border-error/30 text-error active:scale-98 transition-all font-bold text-sm py-3 px-4 rounded-2xl flex items-center justify-center gap-2 shadow-2xs hover:shadow-xs"
                >
                    <LogOutIcon size={18} />
                    <span>{isSigningOut ? 'Cerrando sesión...' : 'Cerrar Sesión'}</span>
                </button>
                <p className="text-[11px] text-center text-placeholder">
                    SmartEval v1.0 • Universidad de Talca
                </p>
            </section>
        </div>
    );
};
