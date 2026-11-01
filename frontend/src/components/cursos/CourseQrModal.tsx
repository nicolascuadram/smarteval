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
        link.download = `QR_${course.codigo.toUpperCase()}_${course.periodo}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        feedback.success('QR descargado', 'La imagen PNG de alta resolución ha sido descargada.');
    };

    if (!course) return null;

    if (isProjecting) {
        return (
            <div className="fixed inset-0 z-50 bg-surface flex flex-col items-center justify-between p-6 sm:p-12 animate-in fade-in duration-200">
                <div className="w-full flex justify-between items-center max-w-4xl">
                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-bold text-lg">
                            {course.codigo}
                        </div>
                        <div>
                            <h2 className="text-2xl sm:text-3xl font-extrabold text-heading">
                                {course.nombre}
                            </h2>
                            <p className="text-sm sm:text-base text-neutral font-medium">
                                <span className="tabular-nums">Período {course.periodo}</span> • Acceso Rápido Estudiantil
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsProjecting(false)}
                        className="px-5 py-2.5 min-h-[44px] rounded-xl border border-border bg-surface text-heading font-semibold hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary transition-colors cursor-pointer"
                    >
                        Salir de Proyección
                    </button>
                </div>

                <div className="flex flex-col items-center justify-center my-auto gap-6 text-center">
                    <div className="bg-white p-6 rounded-3xl shadow-xl border border-border/80">
                        {qrDataUrl ? (
                            <img
                                src={qrDataUrl}
                                alt={`Código QR ${course.nombre}`}
                                className="w-72 h-72 sm:w-96 sm:h-96 object-contain"
                            />
                        ) : (
                            <div className="w-72 h-72 sm:w-96 sm:h-96 flex items-center justify-center bg-secondary/50 rounded-2xl animate-pulse text-neutral">
                                Generando código QR...
                            </div>
                        )}
                    </div>
                    <div className="max-w-md">
                        <p className="text-lg font-bold text-heading">
                            Escanea con tu teléfono para acceder a la asignatura
                        </p>
                        <p className="text-sm text-neutral mt-1">
                            Apunta con la cámara de tu smartphone o usa el escáner de SmartEval
                        </p>
                    </div>
                </div>

                <div className="text-xs text-neutral">
                    SmartEval • Universidad de Talca
                </div>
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
                        <span className="text-xs font-bold text-primary tracking-wide uppercase px-2.5 py-0.5 rounded-md bg-primary/10">
                            {course.codigo}
                        </span>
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
                        Los estudiantes que escaneen este código accederán directamente al portal del curso.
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
