import React, { useState, useEffect, useRef } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { FlashlightIcon, SwitchCameraIcon, XIcon, ArrowRightIcon, AlertCircleIcon } from '@components/icons/react/Icons';
import { feedback } from '@core/utils/feedback';

export const QrScanner: React.FC = () => {
    const scannerId = 'smarteval-qr-reader';
    const scannerRef = useRef<Html5Qrcode | null>(null);
    const [isScanning, setIsScanning] = useState(false);
    const [hasPermissionError, setHasPermissionError] = useState(false);
    const [permissionErrorMessage, setPermissionErrorMessage] = useState('');
    const [isTorchOn, setIsTorchOn] = useState(false);
    const [isTorchSupported, setIsTorchSupported] = useState(false);
    const [cameras, setCameras] = useState<Array<{ id: string; label: string }>>([]);
    const [currentCameraIndex, setCurrentCameraIndex] = useState(0);
    const [isProcessingRedirect, setIsProcessingRedirect] = useState(false);
    const [isManualModalOpen, setIsManualModalOpen] = useState(false);
    const [manualCode, setManualCode] = useState('');

    // Iniciar escáner
    const startScanner = async (cameraIdOrFacingMode: string | { facingMode: string }) => {
        try {
            setHasPermissionError(false);
            setPermissionErrorMessage('');

            // Si ya existe una instancia activa, detenerla primero
            if (scannerRef.current) {
                if (scannerRef.current.isScanning) {
                    await scannerRef.current.stop();
                }
                scannerRef.current.clear();
            }

            const qrScanner = new Html5Qrcode(scannerId, {
                formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
                verbose: false,
            });
            scannerRef.current = qrScanner;

            const config = {
                fps: 15,
                qrbox: { width: 250, height: 250 },
                aspectRatio: 1.0,
            };

            await qrScanner.start(
                cameraIdOrFacingMode,
                config,
                (decodedText) => {
                    handleScanSuccess(decodedText);
                },
                () => {
                    // Ignorar errores por frame sin QR
                }
            );

            setIsScanning(true);

            // Verificar soporte de linterna / flash
            try {
                const capabilities = qrScanner.getRunningTrackCameraCapabilities();
                if (capabilities && (capabilities as any).torchFeature?.isSupported?.()) {
                    setIsTorchSupported(true);
                } else if (capabilities && 'torch' in capabilities) {
                    setIsTorchSupported(true);
                } else {
                    setIsTorchSupported(false);
                }
            } catch (_) {
                setIsTorchSupported(false);
            }
        } catch (err: any) {
            console.error('Error al iniciar la cámara:', err);
            setIsScanning(false);
            setHasPermissionError(true);
            const msg = err.message || '';
            if (msg.includes('NotAllowedError') || msg.includes('Permission')) {
                setPermissionErrorMessage('Se requiere permiso para acceder a la cámara de tu dispositivo.');
            } else if (msg.includes('NotFoundError') || msg.includes('DevicesNotFoundError')) {
                setPermissionErrorMessage('No se encontró ninguna cámara disponible en tu dispositivo.');
            } else {
                setPermissionErrorMessage('No se pudo acceder a la cámara. Revisa los permisos de tu navegador.');
            }
        }
    };

    // Inicializar cámaras al montar
    useEffect(() => {
        let isMounted = true;

        Html5Qrcode.getCameras()
            .then((devices) => {
                if (!isMounted) return;
                if (devices && devices.length > 0) {
                    setCameras(devices);
                    // Preferir cámara trasera si existe
                    const backCamIndex = devices.findIndex((d) =>
                        d.label.toLowerCase().includes('back') ||
                        d.label.toLowerCase().includes('trasera') ||
                        d.label.toLowerCase().includes('environment')
                    );
                    const initialIndex = backCamIndex !== -1 ? backCamIndex : 0;
                    setCurrentCameraIndex(initialIndex);
                    startScanner(devices[initialIndex].id);
                } else {
                    // Fallback a facingMode environment
                    startScanner({ facingMode: 'environment' });
                }
            })
            .catch(() => {
                if (isMounted) {
                    startScanner({ facingMode: 'environment' });
                }
            });

        return () => {
            isMounted = false;
            if (scannerRef.current) {
                if (scannerRef.current.isScanning) {
                    scannerRef.current.stop().catch(() => {});
                }
                scannerRef.current.clear();
            }
        };
    }, []);

    // Manejar detección exitosa del código QR
    const handleScanSuccess = async (decodedText: string) => {
        if (isProcessingRedirect) return;
        setIsProcessingRedirect(true);

        // Haptic feedback
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
            navigator.vibrate([80, 40, 80]);
        }

        feedback.success('¡Código QR detectado!', 'Accediendo a la evaluación...');

        // Detener cámara
        if (scannerRef.current && scannerRef.current.isScanning) {
            try {
                await scannerRef.current.stop();
            } catch (_) {}
        }

        // Resolver redirección
        let targetUrl = '';
        const trimmed = decodedText.trim();

        // 1. Si es una URL completa
        try {
            const parsedUrl = new URL(trimmed);
            if (parsedUrl.pathname.startsWith('/e/')) {
                parsedUrl.searchParams.set('src', 'qr');
                targetUrl = `${parsedUrl.pathname}?${parsedUrl.searchParams.toString()}`;
            } else {
                targetUrl = trimmed;
            }
        } catch (_) {
            // 2. Si es una ruta relativa o slug directo
            const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
            const basePath = cleanPath.startsWith('/e/') ? cleanPath : `/e/${cleanPath.replace(/^\//, '')}`;
            const sep = basePath.includes('?') ? '&' : '?';
            targetUrl = `${basePath}${sep}src=qr`;
        }

        setTimeout(() => {
            window.location.href = targetUrl;
        }, 500);
    };

    // Alternar Flash / Linterna
    const toggleTorch = async () => {
        if (!scannerRef.current || !isScanning) return;
        try {
            const nextState = !isTorchOn;
            await scannerRef.current.applyVideoConstraints({
                advanced: [{ torch: nextState } as any],
            });
            setIsTorchOn(nextState);
            feedback.info(nextState ? 'Linterna activada' : 'Linterna desactivada');
        } catch (err: any) {
            console.warn('Linterna no soportada o error:', err);
            feedback.error('Flash no disponible', 'Tu dispositivo o navegador no permite encender la linterna.');
        }
    };

    // Cambiar Cámara (Switch)
    const switchCamera = async () => {
        if (cameras.length > 1) {
            const nextIndex = (currentCameraIndex + 1) % cameras.length;
            setCurrentCameraIndex(nextIndex);
            await startScanner(cameras[nextIndex].id);
            feedback.info('Cámara cambiada', cameras[nextIndex].label || `Cámara ${nextIndex + 1}`);
        } else {
            // Alternar facingMode
            const nextFacing = currentCameraIndex === 0 ? 'user' : 'environment';
            setCurrentCameraIndex(currentCameraIndex === 0 ? 1 : 0);
            await startScanner({ facingMode: nextFacing });
            feedback.info('Cámara alternada');
        }
    };

    // Ingreso manual de código
    const handleManualSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const code = manualCode.trim();
        if (!code) return;

        feedback.info('Accediendo...', `Cargando evaluación`);
        if (code.startsWith('/e/')) {
            window.location.href = code;
        } else if (code.startsWith('e/')) {
            window.location.href = `/${code}`;
        } else {
            window.location.href = `/e/${encodeURIComponent(code)}`;
        }
    };

    return (
        <div className="w-full max-w-sm mx-auto px-4 py-2 sm:py-3 flex flex-col items-center justify-center">
            {/* Contenedor del Visor del Escáner (proporción óptima sin desbordar el viewport en desktop) */}
            <div className="relative w-64 h-64 sm:w-64 sm:h-64 lg:w-60 lg:h-60 rounded-3xl overflow-hidden bg-heading shadow-xl flex items-center justify-center border border-heading">
                {/* Elemento de Renderizado de html5-qrcode */}
                <div
                    id={scannerId}
                    className="w-full h-full object-cover [&>video]:w-full [&>video]:h-full [&>video]:object-cover"
                />

                {/* Marcador Visual: 4 Esquinas Azules de Precisión (Retículas de enfoque) */}
                <div className="absolute inset-0 pointer-events-none p-4 flex flex-col justify-between z-20">
                    <div className="flex justify-between items-start">
                        {/* Esquina Superior Izquierda */}
                        <div className="w-8 h-8 sm:w-9 sm:h-9 border-t-2 border-l-2 border-primary shadow-sm" />
                        {/* Esquina Superior Derecha */}
                        <div className="w-8 h-8 sm:w-9 sm:h-9 border-t-2 border-r-2 border-primary shadow-sm" />
                    </div>
                    <div className="flex justify-between items-end">
                        {/* Esquina Inferior Izquierda */}
                        <div className="w-8 h-8 sm:w-9 sm:h-9 border-b-2 border-l-2 border-primary shadow-sm" />
                        {/* Esquina Inferior Derecha */}
                        <div className="w-8 h-8 sm:w-9 sm:h-9 border-b-2 border-r-2 border-primary shadow-sm" />
                    </div>
                </div>

                {/* Línea de Escaneo Animada */}
                {isScanning && !hasPermissionError && !isProcessingRedirect && (
                    <div className="absolute inset-x-8 h-0.5 bg-gradient-to-r from-transparent via-primary to-transparent animate-pulse shadow-[0_0_12px_#004AC6] z-10 top-1/2 -translate-y-1/2 pointer-events-none" />
                )}

                {/* Estado de Error o Permisos */}
                {hasPermissionError && (
                    <div className="absolute inset-0 z-30 bg-heading/95 p-6 flex flex-col items-center justify-center text-center text-white">
                        <div className="w-12 h-12 rounded-full bg-error-bg/20 text-error-border flex items-center justify-center mb-3">
                            <AlertCircleIcon size={24} />
                        </div>
                        <h3 className="text-sm font-bold mb-1.5 text-white">Acceso a Cámara</h3>
                        <p className="text-xs text-secondary leading-relaxed mb-4">
                            {permissionErrorMessage}
                        </p>
                        <button
                            type="button"
                            onClick={() => startScanner({ facingMode: 'environment' })}
                            className="btn btn-primary min-h-[44px] px-5 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                        >
                            Reintentar
                        </button>
                    </div>
                )}

                {/* Estado de Procesando Redirección */}
                {isProcessingRedirect && (
                    <div className="absolute inset-0 z-30 bg-heading/90 p-6 flex flex-col items-center justify-center text-center text-white backdrop-blur-xs">
                        <div className="w-10 h-10 rounded-full border-3 border-primary border-t-transparent animate-spin mb-3" />
                        <p className="text-sm font-bold text-white">Cargando evaluación...</p>
                    </div>
                )}
            </div>

            {/* Texto Descriptivo */}
            <p className="text-xs sm:text-sm text-neutral text-center max-w-xs font-normal leading-relaxed mt-3 mb-4 sm:mt-4 sm:mb-5">
                Posiciona el código QR dentro del marco para escanearlo automáticamente.
            </p>

            {/* Botones de Acción (Flash y Switch con target mínimo de 48-52px) */}
            <div className="flex items-center justify-center gap-6 sm:gap-8">
                {/* Botón Flash (solo visible si el dispositivo soporta linterna) */}
                {isTorchSupported && (
                    <div className="flex flex-col items-center">
                        <button
                            type="button"
                            onClick={toggleTorch}
                            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center transition-all shadow-md active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/50 ${
                                isTorchOn
                                    ? 'bg-warning text-white ring-4 ring-warning/30'
                                    : 'bg-primary hover:bg-primary/90 text-white shadow-primary/20'
                            }`}
                            title={isTorchOn ? 'Apagar linterna' : 'Encender linterna'}
                            aria-label={isTorchOn ? 'Apagar linterna' : 'Encender linterna'}
                            aria-pressed={isTorchOn}
                        >
                            <FlashlightIcon size={20} />
                        </button>
                        <span className="text-micro sm:text-xs font-semibold text-heading text-center mt-1.5">
                            Flash
                        </span>
                    </div>
                )}

                {/* Botón Switch Cámara */}
                <div className="flex flex-col items-center">
                    <button
                        type="button"
                        onClick={switchCamera}
                        className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-primary hover:bg-primary/90 text-white flex items-center justify-center shadow-md shadow-primary/20 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/50"
                        title="Cambiar cámara"
                        aria-label="Cambiar entre cámaras disponibles"
                    >
                        <SwitchCameraIcon size={20} />
                    </button>
                    <span className="text-micro sm:text-xs font-semibold text-heading text-center mt-1.5">
                        Switch
                    </span>
                </div>
            </div>

            {/* Opción Alternativa: Ingresar Código Manualmente con área táctil >= 44x44px */}
            <div className="mt-4 sm:mt-5 text-center">
                <button
                    type="button"
                    onClick={() => setIsManualModalOpen(true)}
                    className="text-xs text-neutral hover:text-primary underline font-medium transition-colors cursor-pointer bg-transparent border-0 min-h-[44px] py-1.5 px-3 inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
                >
                    ¿Problemas con la cámara? Ingresar código manualmente
                </button>
            </div>

            {/* Modal de Ingreso Manual sin Requerir Autenticación */}
            {isManualModalOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="manual-code-title"
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
                >
                    <div className="bg-surface rounded-2xl border border-border shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-150">
                        {/* Header */}
                        <div className="bg-surface flex items-center justify-between px-6 py-4 border-b border-border">
                            <h3 id="manual-code-title" className="text-base font-bold text-heading">
                                Ingresar Código
                            </h3>
                            <button
                                type="button"
                                onClick={() => setIsManualModalOpen(false)}
                                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg text-placeholder hover:text-heading hover:bg-tertiary flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                title="Cerrar modal"
                                aria-label="Cerrar modal de ingreso manual"
                            >
                                <XIcon size={18} />
                            </button>
                        </div>

                        {/* Formulario */}
                        <form onSubmit={handleManualSubmit} className="p-6 flex flex-col gap-4">
                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="manual-eval-code" className="text-xs font-bold text-heading">
                                    Código o ID de Evaluación
                                </label>
                                <input
                                    type="text"
                                    id="manual-eval-code"
                                    placeholder="Ej: bio101-p1 o identificador UUID"
                                    value={manualCode}
                                    onChange={(e) => setManualCode(e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-3.5 py-2.5 text-sm text-heading placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-primary shadow-2xs lowercase min-h-[44px]"
                                    autoFocus
                                    required
                                />
                                <span className="text-micro text-placeholder leading-relaxed">
                                    Ingresa el identificador único o enlace proporcionado por tu docente.
                                </span>
                            </div>

                            <div className="flex justify-end items-center gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setIsManualModalOpen(false)}
                                    className="btn btn-secondary min-h-[44px] px-4 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className="btn btn-primary min-h-[44px] px-4 py-2 text-sm flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                                >
                                    <span>Ingresar</span>
                                    <ArrowRightIcon size={16} />
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
