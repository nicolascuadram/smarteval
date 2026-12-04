import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { Modal } from '@components/ui';
import { feedback } from '@core/utils/feedback';
import {
    ScanQrCodeIcon,
    DownloadIcon,
    CopyIcon,
    CheckIcon,
    GraduationCapIcon,
    CalendarIcon,
    BookOpenIcon,
    Maximize2Icon,
    Minimize2Icon,
    InfoIcon,
} from '@components/icons/react/Icons';
import type { Curso } from '@core/types/database.types';

interface CourseQrModalProps {
    course: Curso | null;
    isOpen: boolean;
    onClose: () => void;
}

export const CourseQrModal: React.FC<CourseQrModalProps> = ({
    course,
    isOpen,
    onClose,
}) => {
    const [qrDataUrl, setQrDataUrl] = useState<string>('');
    const [copied, setCopied] = useState<boolean>(false);
    const [isProjecting, setIsProjecting] = useState<boolean>(false);
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

    useEffect(() => {
        if (!isProjecting) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsProjecting(false);
                if (document.fullscreenElement) {
                    document.exitFullscreen().catch(() => {});
                }
            }
        };

        const handleFullscreenChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
        };

        window.addEventListener('keydown', handleKeyDown);
        document.addEventListener('fullscreenchange', handleFullscreenChange);

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
        };
    }, [isProjecting]);

    const toggleFullscreen = async () => {
        try {
            if (!document.fullscreenElement) {
                await document.documentElement.requestFullscreen();
            } else {
                await document.exitFullscreen();
            }
        } catch (e) {
            console.error('[CourseQrModal] Error al alternar pantalla completa:', e);
        }
    };

    const handleExitProjecting = () => {
        setIsProjecting(false);
        if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
        }
    };

    const getCourseUrl = (): string => {
        if (!course) return '';
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        return `${origin}/c/${course.id}?src=qr`;
    };

    useEffect(() => {
        if (!isOpen || !course) return;

        const url = getCourseUrl();
        QRCode.toDataURL(url, {
            errorCorrectionLevel: 'H',
            margin: 2,
            width: 480,
            color: {
                dark: '#004AC6', // Azul UTalca institucional
                light: '#FFFFFF',
            },
        })
            .then((data) => setQrDataUrl(data))
            .catch((err) => {
                console.error('[CourseQrModal] Error generando QR:', err);
                feedback.error('Error al generar código QR', 'No se pudo generar la imagen del código QR.');
            });
    }, [isOpen, course]);

    const handleCopyLink = async () => {
        const url = getCourseUrl();
        try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            feedback.success('Enlace copiado', 'El enlace directo del curso ha sido copiado al portapapeles.');
            setTimeout(() => setCopied(false), 2500);
        } catch (e) {
            feedback.error('Error al copiar', 'No se pudo acceder al portapapeles.');
        }
    };

    const handleDownloadQr = () => {
        if (!qrDataUrl || !course) return;
        const link = document.createElement('a');
        link.href = qrDataUrl;
        link.download = `QR_${(course.codigo || course.nombre || 'CURSO').toUpperCase().replace(/[^A-Z0-9]/g, '_')}_${course.periodo}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        feedback.success('QR descargado', 'La imagen PNG de alta resolución ha sido descargada.');
    };

    if (!course) return null;

    if (isProjecting) {
        return (
            <div className="fixed inset-0 z-50 bg-surface flex flex-col justify-between p-6 sm:p-8 md:p-10 h-screen w-screen overflow-hidden animate-in fade-in duration-200 select-none">
                {/* Barra Superior */}
                <header className="w-full flex justify-between items-center shrink-0 border-b border-border/60 pb-4">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold shrink-0">
                            <ScanQrCodeIcon size={22} />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="flex h-2 w-2 rounded-full bg-success animate-pulse" />
                                <span className="text-xs font-bold text-primary uppercase tracking-wider">
                                    Modo Proyección en Aula
                                </span>
                                <span className="text-xs text-neutral">|</span>
                                <span className="text-xs text-neutral font-medium">Acceso Asignatura</span>
                            </div>
                            <p className="text-xs text-neutral hidden sm:block">
                                Universidad de Talca • Plataforma Pedagógica
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={toggleFullscreen}
                            className="hidden sm:inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl border border-border bg-surface text-heading text-xs sm:text-sm font-semibold hover:bg-secondary transition-colors cursor-pointer"
                            title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
                        >
                            {isFullscreen ? <Minimize2Icon size={16} /> : <Maximize2Icon size={16} />}
                            <span>{isFullscreen ? 'Ventana Normal' : 'Pantalla Completa'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleExitProjecting}
                            className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-secondary hover:bg-tertiary border border-border text-heading text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                        >
                            <span>Salir</span>
                            <kbd className="px-1.5 py-0.5 text-[10px] bg-surface rounded border border-border text-neutral font-mono shadow-2xs">ESC</kbd>
                        </button>
                    </div>
                </header>

                {/* Contenido Central: Split 2 Columnas adaptativo para proyectores (Zero-Cutoff) */}
                <main className="flex-1 min-h-0 w-full max-w-6xl mx-auto flex flex-col lg:grid lg:grid-cols-12 gap-6 lg:gap-10 items-center justify-center py-4">
                    {/* Columna Izquierda: Información de Asignatura y Pasos */}
                    <div className="lg:col-span-7 flex flex-col justify-center gap-4 sm:gap-5 w-full">
                        <div>
                            <div className="flex flex-wrap items-center gap-2 mb-2">
                                {course.codigo && (
                                    <span className="text-xs font-bold text-primary px-2.5 py-0.5 rounded-md bg-primary/10 uppercase tracking-wide">
                                        {course.codigo}
                                    </span>
                                )}
                                <span className="text-xs font-semibold text-neutral px-2.5 py-0.5 rounded-md bg-secondary border border-border tabular-nums">
                                    Período {course.periodo}
                                </span>
                            </div>
                            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-heading tracking-tight leading-tight line-clamp-2">
                                {course.nombre}
                            </h1>
                            {course.descripcion && (
                                <p className="text-sm text-neutral line-clamp-2 mt-1">
                                    {course.descripcion}
                                </p>
                            )}
                        </div>

                        {/* Pasos pedagógicos para los estudiantes */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                            <div className="p-3 rounded-xl bg-secondary/60 border border-border/70 flex flex-col gap-1">
                                <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">1</span>
                                <p className="text-xs font-bold text-heading mt-0.5">Apunta con la cámara</p>
                                <p className="text-[11px] text-neutral leading-snug">Usa la app de cámara o lector QR de tu teléfono.</p>
                            </div>
                            <div className="p-3 rounded-xl bg-secondary/60 border border-border/70 flex flex-col gap-1">
                                <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">2</span>
                                <p className="text-xs font-bold text-heading mt-0.5">Escanea el código</p>
                                <p className="text-[11px] text-neutral leading-snug">Presiona el enlace institucional para unirte al curso.</p>
                            </div>
                            <div className="p-3 rounded-xl bg-secondary/60 border border-border/70 flex flex-col gap-1">
                                <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">3</span>
                                <p className="text-xs font-bold text-heading mt-0.5">Revisa tus contenidos</p>
                                <p className="text-[11px] text-neutral leading-snug">Accede al listado de evaluaciones y material disponible.</p>
                            </div>
                        </div>

                        {/* Aviso de acceso institucional en proyector */}
                        <div className="p-3 rounded-xl bg-tertiary/70 border border-border flex items-start gap-2.5 text-xs text-neutral">
                            <InfoIcon size={16} className="text-primary shrink-0 mt-0.5" />
                            <span>
                                <strong className="text-heading">Requiere cuenta institucional:</strong> este QR dirige al portal de la asignatura (a diferencia del QR individual de una evaluación, que permite acceso a invitados en cursos públicos).
                            </span>
                        </div>

                        {/* Acceso Directo por Enlace */}
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 p-3 bg-secondary/30 rounded-xl border border-border/70">
                            <div className="min-w-0 flex-1">
                                <p className="text-[11px] font-semibold text-neutral">Enlace directo de la asignatura:</p>
                                <code className="text-xs font-mono font-medium text-heading truncate block mt-0.5">
                                    {getCourseUrl()}
                                </code>
                            </div>
                            <button
                                type="button"
                                onClick={handleCopyLink}
                                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-surface hover:bg-secondary border border-border text-heading shrink-0 transition-colors cursor-pointer"
                            >
                                {copied ? <CheckIcon size={14} className="text-success" /> : <CopyIcon size={14} />}
                                <span>{copied ? 'Copiado' : 'Copiar URL'}</span>
                            </button>
                        </div>
                    </div>

                    {/* Columna Derecha: Tarjeta de Código QR Bounded (Zero vertical overflow) */}
                    <div className="lg:col-span-5 flex flex-col items-center justify-center w-full">
                        <div className="bg-white p-4 sm:p-6 rounded-3xl shadow-xl border border-border/80 flex items-center justify-center aspect-square max-h-[44vh] sm:max-h-[48vh] lg:max-h-[50vh] w-auto">
                            {qrDataUrl ? (
                                <img
                                    src={qrDataUrl}
                                    alt={`Código QR ${course.nombre}`}
                                    className="max-h-full max-w-full object-contain"
                                />
                            ) : (
                                <div className="w-48 h-48 flex items-center justify-center bg-secondary/50 rounded-2xl animate-pulse text-neutral text-xs">
                                    Generando código QR...
                                </div>
                            )}
                        </div>
                        <p className="text-xs text-neutral mt-2.5 text-center font-medium">
                            Alta resolución legible desde cualquier punto de la sala
                        </p>
                    </div>
                </main>

                {/* Pie de Página Institucional */}
                <footer className="w-full flex justify-between items-center shrink-0 border-t border-border/60 pt-3 text-xs text-neutral">
                    <span className="font-medium">Universidad de Talca • SmartEval</span>
                    <span className="hidden sm:inline">Presiona <kbd className="px-1.5 py-0.5 text-[10px] bg-secondary rounded border border-border text-heading font-mono shadow-2xs">ESC</kbd> para salir</span>
                </footer>
            </div>
        );
    }

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={
                <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                        <ScanQrCodeIcon size={20} />
                    </div>
                    <span>Código QR del Curso</span>
                </div>
            }
            maxWidth="md"
        >
            <div className="p-6 flex flex-col gap-6">
                {/* Cabecera del Curso */}
                <div className="bg-secondary/40 border border-border rounded-2xl p-4 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                        {course.codigo && (
                            <span className="text-xs font-bold text-primary tracking-wide uppercase px-2.5 py-0.5 rounded-md bg-primary/10">
                                {course.codigo}
                            </span>
                        )}
                        <span className="text-xs font-semibold text-neutral flex items-center gap-1.5 tabular-nums">
                            <CalendarIcon size={14} />
                            {course.periodo}
                        </span>
                    </div>
                    <h3 className="text-base font-bold text-heading line-clamp-1">
                        {course.nombre}
                    </h3>
                    <p className="text-xs text-neutral line-clamp-2">
                        {course.descripcion || 'Sin descripción ingresada.'}
                    </p>
                </div>

                {/* Contenedor del Código QR */}
                <div className="flex flex-col items-center justify-center gap-3">
                    <div className="bg-white p-4 rounded-2xl border border-border shadow-xs">
                        {qrDataUrl ? (
                            <img
                                src={qrDataUrl}
                                alt={`Código QR ${course.nombre}`}
                                className="w-56 h-56 object-contain"
                            />
                        ) : (
                            <div className="w-56 h-56 flex items-center justify-center bg-secondary/50 rounded-xl animate-pulse text-xs text-neutral">
                                Generando QR...
                            </div>
                        )}
                    </div>
                    <span className="text-xs text-neutral text-center max-w-xs">
                        Los estudiantes que escaneen este código accederán al portal de la asignatura.
                    </span>
                </div>

                {/* Aviso sobre inicio de sesión institucional */}
                <div className="p-3 rounded-xl bg-tertiary/70 border border-border flex items-start gap-2.5 text-xs text-neutral">
                    <InfoIcon size={16} className="text-primary shrink-0 mt-0.5" />
                    <span>
                        Este código QR dirige al portal de la asignatura y requiere que el estudiante inicie sesión con su cuenta institucional (a diferencia del QR de una evaluación, que permite acceso directo a invitados en cursos públicos).
                    </span>
                </div>

                {/* Acceso por enlace directo */}
                <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-heading">
                        Enlace directo del curso
                    </label>
                    <div className="flex items-center gap-2">
                        <input
                            type="text"
                            readOnly
                            value={getCourseUrl()}
                            className="w-full bg-secondary/30 border border-border rounded-xl px-3 py-2 text-xs font-mono text-heading focus:outline-none select-all"
                        />
                        <button
                            type="button"
                            onClick={handleCopyLink}
                            className="px-3.5 py-2 min-h-[40px] rounded-xl border border-border bg-surface text-heading hover:bg-secondary text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
                        >
                            {copied ? (
                                <>
                                    <CheckIcon size={14} className="text-primary" />
                                    <span>Copiado</span>
                                </>
                            ) : (
                                <>
                                    <CopyIcon size={14} />
                                    <span>Copiar</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>

                {/* Botones de acción */}
                <div className="grid grid-cols-2 gap-3 pt-2">
                    <button
                        type="button"
                        onClick={handleDownloadQr}
                        disabled={!qrDataUrl}
                        className="w-full py-2.5 px-4 min-h-[44px] rounded-xl border border-border bg-surface text-heading hover:bg-secondary font-semibold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
                    >
                        <DownloadIcon size={16} />
                        Descargar PNG
                    </button>
                    <button
                        type="button"
                        onClick={() => setIsProjecting(true)}
                        disabled={!qrDataUrl}
                        className="w-full py-2.5 px-4 min-h-[44px] rounded-xl bg-primary text-white hover:bg-primary-hover font-semibold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50 shadow-xs cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
                    >
                        <ScanQrCodeIcon size={16} />
                        Proyectar en Aula
                    </button>
                </div>
            </div>
        </Modal>
    );
};
