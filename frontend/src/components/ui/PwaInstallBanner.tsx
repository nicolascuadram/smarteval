import React, { useState, useEffect } from 'react';
import { GraduationCapIcon, XIcon } from '@components/icons/react/Icons';

export const PwaInstallBanner: React.FC = () => {
    const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
    const [isVisible, setIsVisible] = useState(false);
    const [isIos, setIsIos] = useState(false);
    const [showHelpModal, setShowHelpModal] = useState(false);

    useEffect(() => {
        // 1. Comprobar si ya está instalada en modo standalone
        const isStandalone =
            window.matchMedia('(display-mode: standalone)').matches ||
            (window.navigator as any).standalone === true;

        if (isStandalone) {
            setIsVisible(false);
            return;
        }

        // 2. Detectar si es dispositivo iOS
        const userAgent = window.navigator.userAgent.toLowerCase();
        const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
        setIsIos(isIosDevice);

        // 3. Obtener evento capturado previamente de forma global
        if ((window as any).__deferredPwaPrompt) {
            setDeferredPrompt((window as any).__deferredPwaPrompt);
            setIsVisible(true);
        }

        // 4. Escuchar eventos de instalación
        const handlePromptAvailable = (e: any) => {
            const prompt = e.detail || (window as any).__deferredPwaPrompt;
            if (prompt) {
                setDeferredPrompt(prompt);
                setIsVisible(true);
            }
        };

        const handleBeforeInstallPrompt = (e: Event) => {
            e.preventDefault();
            (window as any).__deferredPwaPrompt = e;
            setDeferredPrompt(e);
            setIsVisible(true);
        };

        const handleAppInstalled = () => {
            setIsVisible(false);
            setDeferredPrompt(null);
            (window as any).__deferredPwaPrompt = null;
        };

        window.addEventListener('pwa-prompt-available', handlePromptAvailable);
        window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
        window.addEventListener('pwa-installed', handleAppInstalled);
        window.addEventListener('appinstalled', handleAppInstalled);

        // Si es pantalla móvil (< 640px) y no está en standalone, mostrar el banner
        const isMobileScreen = window.innerWidth < 640;
        if (isMobileScreen) {
            setIsVisible(true);
        }

        return () => {
            window.removeEventListener('pwa-prompt-available', handlePromptAvailable);
            window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
            window.removeEventListener('pwa-installed', handleAppInstalled);
            window.removeEventListener('appinstalled', handleAppInstalled);
        };
    }, []);

    const handleInstallClick = async () => {
        const promptEvent = deferredPrompt || (window as any).__deferredPwaPrompt;

        if (promptEvent) {
            // Activar directamente el diálogo nativo de instalación si el navegador lo proveyó
            try {
                await promptEvent.prompt();
                const choiceResult = await promptEvent.userChoice;
                if (choiceResult && choiceResult.outcome === 'accepted') {
                    setIsVisible(false);
                    setDeferredPrompt(null);
                    (window as any).__deferredPwaPrompt = null;
                }
            } catch (err) {
                console.error('Error al invocar la instalación:', err);
                setShowHelpModal(true);
            }
        } else {
            // Si el navegador bloqueó el prompt automático (ej: por acceder en HTTP vía IP local o iOS)
            setShowHelpModal(true);
        }
    };

    if (!isVisible) return null;

    return (
        <>
            <aside
                aria-label="Instalar SmartEval como aplicación"
                className="sm:hidden fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] inset-x-4 z-50 animate-in slide-in-from-bottom-5 fade-in duration-300 pointer-events-auto"
            >
                <div className="bg-surface border border-border/80 rounded-2xl p-4 shadow-xl flex items-center justify-between gap-3 backdrop-blur-xs">
                    {/* Icono de la App */}
                    <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <GraduationCapIcon size={24} className="text-primary" />
                    </div>

                    {/* Textos */}
                    <div className="flex-1 min-w-0 pr-1">
                        <h4 className="text-sm font-bold text-heading leading-tight truncate">
                            Instalar SmartEval
                        </h4>
                        <p className="text-xs text-neutral mt-0.5 leading-snug line-clamp-2">
                            Accede al escáner y material más rápido desde tu inicio.
                        </p>
                    </div>

                    {/* Acciones con touch targets ergonómicos */}
                    <div className="flex items-center gap-1.5 shrink-0">
                        <button
                            type="button"
                            onClick={handleInstallClick}
                            className="btn btn-primary min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold shadow-xs cursor-pointer active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            Instalar
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsVisible(false)}
                            className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center text-placeholder hover:text-heading hover:bg-tertiary rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            title="Cerrar aviso de instalación"
                            aria-label="Cerrar aviso de instalación"
                        >
                            <XIcon size={18} />
                        </button>
                    </div>
                </div>
            </aside>

            {/* Modal de instrucciones cuando el navegador no dispara prompt automático (ej. conexión HTTP en red local o iOS) */}
            {showHelpModal && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="pwa-install-help-title"
                    className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
                >
                    <div className="bg-surface rounded-2xl border border-border p-6 shadow-2xl w-full max-w-sm flex flex-col gap-4 animate-in slide-in-from-bottom duration-200">
                        <div className="flex items-center justify-between">
                            <h3 id="pwa-install-help-title" className="text-base font-bold text-heading">
                                Instalar SmartEval
                            </h3>
                            <button
                                type="button"
                                onClick={() => setShowHelpModal(false)}
                                className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-placeholder hover:text-heading transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                aria-label="Cerrar instrucciones de instalación"
                            >
                                <XIcon size={18} />
                            </button>
                        </div>
                        {isIos ? (
                            <ol className="text-xs text-neutral space-y-2.5 list-decimal list-inside leading-relaxed">
                                <li>
                                    Toca el botón <strong>Compartir</strong> en la barra inferior de Safari (ícono de un cuadrado con flecha hacia arriba).
                                </li>
                                <li>
                                    Desplázate hacia abajo y selecciona <strong>«Añadir a la pantalla de inicio»</strong>.
                                </li>
                                <li>
                                    Pulsa <strong>«Añadir»</strong> en la esquina superior derecha.
                                </li>
                            </ol>
                        ) : (
                            <ol className="text-xs text-neutral space-y-2.5 list-decimal list-inside leading-relaxed">
                                <li>
                                    Abre el <strong>menú de opciones</strong> de tu navegador (los tres puntos <strong>⋮</strong> en la esquina superior derecha).
                                </li>
                                <li>
                                    Selecciona <strong>«Instalar aplicación»</strong> o <strong>«Añadir a pantalla principal»</strong>.
                                </li>
                                <li>
                                    Confirma pulsando <strong>«Instalar»</strong>.
                                </li>
                            </ol>
                        )}
                        <button
                            type="button"
                            onClick={() => setShowHelpModal(false)}
                            className="btn btn-primary min-h-[44px] w-full mt-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            Entendido
                        </button>
                    </div>
                </div>
            )}
        </>
    );
};
