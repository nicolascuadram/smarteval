import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { Modal } from '@components/ui';
import { feedback } from '@core/utils/feedback';
import {
    ScanQrCodeIcon,
    DownloadIcon,
    CopyIcon,
    CheckIcon,
    EyeIcon,
    EyeOffIcon,
} from '@components/icons/react/Icons';
import type { Evaluacion } from '@core/types/database.types';

interface EvaluationQrModalProps {
    evaluation: Evaluacion | null;
    courseName?: string;
    isOpen: boolean;
    onClose: () => void;
}

export const EvaluationQrModal: React.FC<EvaluationQrModalProps> = ({
    evaluation,
    courseName,
    isOpen,
    onClose,
}) => {
    const [qrDataUrl, setQrDataUrl] = useState<string>('');
    const [copied, setCopied] = useState<boolean>(false);
    const [isProjecting, setIsProjecting] = useState<boolean>(false);

    const getEvaluationUrl = (): string => {
        if (!evaluation) return '';
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        const slugOrId = evaluation.slug_url || evaluation.id;
        return `${origin}/e/${slugOrId}`;
    };

    useEffect(() => {
        if (!isOpen || !evaluation) return;

        const url = getEvaluationUrl();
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
                console.error('[EvaluationQrModal] Error generando QR:', err);
                feedback.error('Error al generar código QR', 'No se pudo generar la imagen del código QR.');
            });
    }, [isOpen, evaluation]);

    const handleCopyLink = async () => {
        const url = getEvaluationUrl();
        try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            feedback.success('Enlace copiado', 'El enlace directo de la evaluación ha sido copiado al portapapeles.');
            setTimeout(() => setCopied(false), 2500);
        } catch (e) {
            feedback.error('Error al copiar', 'No se pudo acceder al portapapeles.');
        }
    };

    const handleDownloadQr = () => {
        if (!qrDataUrl || !evaluation) return;
        const link = document.createElement('a');
        link.href = qrDataUrl;
        const sanitizedTitle = evaluation.titulo
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '_')
            .replace(/_+/g, '_');
        link.download = `QR_EVAL_${sanitizedTitle}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        feedback.success('QR descargado', 'La imagen PNG de alta resolución ha sido descargada.');
    };

    if (!evaluation) return null;

    if (isProjecting) {
        return (
            <div className="fixed inset-0 z-50 bg-surface flex flex-col items-center justify-between p-6 sm:p-12 animate-in fade-in duration-200">
                <div className="w-full flex justify-between items-center max-w-4xl">
                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-bold text-lg shrink-0">
                            <ScanQrCodeIcon size={26} />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-primary px-2.5 py-0.5 rounded-md bg-primary/10 uppercase tracking-wide">
                                    {evaluation.tipo}
                                </span>
                                {courseName && (
                                    <span className="text-xs text-neutral font-medium">
                                        • {courseName}
                                    </span>
                                )}
                            </div>
                            <h2 className="text-2xl sm:text-3xl font-extrabold text-heading line-clamp-1 mt-0.5">
                                {evaluation.titulo}
                            </h2>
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
                                alt={`Código QR ${evaluation.titulo}`}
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
                            Escanea con tu teléfono para acceder a la evaluación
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
                    <span>Código QR de la Evaluación</span>
                </div>
            }
            maxWidth="md"
        >
            <div className="p-6 flex flex-col gap-6">
                {/* Cabecera de la Evaluación */}
                <div className="bg-secondary/40 border border-border rounded-2xl p-4 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-primary tracking-wide uppercase px-2.5 py-0.5 rounded-md bg-primary/10">
                            {evaluation.tipo}
                        </span>
                        <div className="flex items-center gap-1.5">
                            {evaluation.estado === 'VISIBLE' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-success-bg text-success border border-success-border">
                                    <EyeIcon size={12} />
                                    <span>Visible</span>
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-tertiary text-neutral border border-border">
                                    <EyeOffIcon size={12} />
                                    <span>Oculto</span>
                                </span>
                            )}
                        </div>
                    </div>
                    <h3 className="text-base font-bold text-heading line-clamp-1">
                        {evaluation.titulo}
                    </h3>
                    {courseName && (
                        <p className="text-xs text-neutral">
                            Asignatura: <span className="font-semibold text-heading">{courseName}</span>
                        </p>
                    )}
                </div>

                {/* Contenedor del Código QR */}
                <div className="flex flex-col items-center justify-center gap-3">
                    <div className="bg-white p-4 rounded-2xl border border-border shadow-xs">
                        {qrDataUrl ? (
                            <img
                                src={qrDataUrl}
                                alt={`Código QR ${evaluation.titulo}`}
                                className="w-56 h-56 object-contain"
                            />
                        ) : (
                            <div className="w-56 h-56 flex items-center justify-center bg-secondary/50 rounded-xl animate-pulse text-xs text-neutral">
                                Generando QR...
                            </div>
                        )}
                    </div>
                    <span className="text-xs text-neutral text-center max-w-xs">
                        Los estudiantes que escaneen este código accederán al repositorio de archivos de la evaluación.
                    </span>
                </div>

                {/* Acceso por enlace directo */}
                <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-heading">
                        Enlace directo de la evaluación
                    </label>
                    <div className="flex items-center gap-2">
                        <input
                            type="text"
                            readOnly
                            value={getEvaluationUrl()}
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
