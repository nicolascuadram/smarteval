import React, { useState, useEffect, useRef } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { FlashlightIcon, SwitchCameraIcon, XIcon, ArrowRightIcon } from '../icons/react/Icons';
import { feedback } from '../../utils/feedback';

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
        <div className="flex-1 w-full max-w-md mx-auto px-4 py-8 md:py-12 flex flex-col items-center justify-center min-h-[calc(100vh-5rem)]">
            {/* Contenedor del Visor del Escáner */}
            <div className="relative w-72 h-72 sm:w-80 sm:h-80 rounded-3xl overflow-hidden bg-[#0F172A] shadow-2xl flex items-center justify-center border border-slate-800">
                {/* Elemento de Renderizado de html5-qrcode */}
                <div
                    id={scannerId}
                    className="w-full h-full object-cover [&>video]:w-full [&>video]:h-full [&>video]:object-cover"
                />

                {/* Marcador Visual: 4 Esquinas Azules Redondeadas (Retículas de enfoque) */}
                <div className="absolute inset-0 pointer-events-none p-5 flex flex-col justify-between z-20">
                    <div className="flex justify-between items-start">
                        {/* Esquina Superior Izquierda */}
                        <div className="w-10 h-10 border-t-4 border-l-4 border-primary rounded-tl-2xl shadow-sm" />
                        {/* Esquina Superior Derecha */}
                        <div className="w-10 h-10 border-t-4 border-r-4 border-primary rounded-tr-2xl shadow-sm" />
                    </div>
                    <div className="flex justify-between items-end">
                        {/* Esquina Inferior Izquierda */}
                        <div className="w-10 h-10 border-b-4 border-l-4 border-primary rounded-bl-2xl shadow-sm" />
                        {/* Esquina Inferior Derecha */}
                        <div className="w-10 h-10 border-b-4 border-r-4 border-primary rounded-br-2xl shadow-sm" />
                    </div>
                </div>

                {/* Línea de Escaneo Animada */}
                {isScanning && !hasPermissionError && !isProcessingRedirect && (
                    <div className="absolute inset-x-8 h-0.5 bg-gradient-to-r from-transparent via-primary to-transparent animate-pulse shadow-[0_0_12px_#004AC6] z-10 top-1/2 -translate-y-1/2 pointer-events-none" />
                )}

                {/* Estado de Error o Permisos */}
                {hasPermissionError && (
                    <div className="absolute inset-0 z-30 bg-[#0F172A]/95 p-6 flex flex-col items-center justify-center text-center text-white">
                        <div className="w-12 h-12 rounded-full bg-red-500/20 text-red-400 flex items-center justify-center mb-3">
                            <span className="text-xl font-bold">!</span>
                        </div>
                        <h3 className="text-sm font-bold mb-1.5 text-white">Acceso a Cámara</h3>
                        <p className="text-xs text-slate-400 leading-relaxed mb-4">
                            {permissionErrorMessage}
                        </p>
                        <button
                            type="button"
                            onClick={() => startScanner({ facingMode: 'environment' })}
                            className="btn btn-primary btn-sm px-4 py-2"
                        >
                            Reintentar
                        </button>
                    </div>
                )}

                {/* Estado de Procesando Redirección */}
                {isProcessingRedirect && (
                    <div className="absolute inset-0 z-30 bg-[#0F172A]/90 p-6 flex flex-col items-center justify-center text-center text-white backdrop-blur-xs">
                        <div className="w-10 h-10 rounded-full border-3 border-primary border-t-transparent animate-spin mb-3" />
                        <p className="text-sm font-bold text-white">Cargando evaluación...</p>
                    </div>
                )}
            </div>

            {/* Texto Descriptivo */}
            <p className="text-sm sm:text-base text-neutral text-center max-w-xs font-normal leading-relaxed mt-6 mb-8">
                Posiciona el código QR dentro del marco para escanearlo automáticamente.
            </p>

            {/* Botones de Acción (Flash y Switch) */}
            <div className="flex items-center justify-center gap-8">
                {/* Botón Flash */}
                <div className="flex flex-col items-center">
                    <button
                        type="button"
                        onClick={toggleTorch}
                        className={`w-14 h-14 rounded-full flex items-center justify-center transition-all shadow-md active:scale-95 cursor-pointer ${
                            isTorchOn
                                ? 'bg-amber-500 text-white ring-4 ring-amber-500/30'
                                : 'bg-primary hover:bg-primary/90 text-white shadow-primary/20'
                        }`}
                        title={isTorchOn ? 'Apagar flash' : 'Encender flash'}
                        aria-label="Flash"
                    >
                        <FlashlightIcon size={22} />
                    </button>
                    <span className="text-xs font-semibold text-heading text-center mt-2.5">
                        Flash
                    </span>
                </div>

                {/* Botón Switch Cámara */}
                <div className="flex flex-col items-center">
                    <button
                        type="button"
                        onClick={switchCamera}
                        className="w-14 h-14 rounded-full bg-primary hover:bg-primary/90 text-white flex items-center justify-center shadow-md shadow-primary/20 active:scale-95 transition-all cursor-pointer"
                        title="Cambiar cámara"
                        aria-label="Switch"
                    >
                        <SwitchCameraIcon size={22} />
                    </button>
                    <span className="text-xs font-semibold text-heading text-center mt-2.5">
                        Switch
                    </span>
                </div>
            </div>

            {/* Opción Alternativa: Ingresar Código Manualmente */}
            <div className="mt-10 text-center">
                <button
                    type="button"
                    onClick={() => setIsManualModalOpen(true)}
                    className="text-xs text-neutral hover:text-primary underline font-medium transition-colors cursor-pointer bg-transparent border-0"
                >
                    ¿Problemas con la cámara? Ingresar código manualmente
                </button>
            </div>

            {/* Modal de Ingreso Manual sin Requerir Autenticación */}
            {isManualModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
                    <div className="bg-background rounded-2xl border border-border shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-150">
                        {/* Header */}
                        <div className="bg-white flex items-center justify-between px-6 py-4 border-b border-border">
                            <h3 className="text-base font-bold text-heading">Ingresar Código</h3>
                            <button
                                type="button"
                                onClick={() => setIsManualModalOpen(false)}
                                className="p-1.5 rounded-lg text-placeholder hover:text-heading hover:bg-tertiary transition-colors cursor-pointer"
                                title="Cerrar modal"
                            >
                                <XIcon size={16} />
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
                                    className="w-full bg-white border border-border rounded-xl px-3.5 py-2.5 text-sm text-heading placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-primary shadow-2xs lowercase"
                                    autoFocus
                                    required
                                />
                                <span className="text-[11px] text-placeholder leading-relaxed">
                                    Ingresa el identificador único o enlace proporcionado por tu docente.
                                </span>
                            </div>

                            <div className="flex justify-end items-center gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setIsManualModalOpen(false)}
                                    className="btn btn-secondary btn-sm"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className="btn btn-primary btn-sm flex items-center gap-1.5"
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
