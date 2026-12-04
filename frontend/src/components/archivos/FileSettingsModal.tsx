import React, { useState, useEffect } from 'react';
import { FileService } from '@services/FileService';
import { EvaluationService } from '@services/EvaluationService';
import { feedback } from '@core/utils/feedback';
import type {
    Archivo,
    Evaluacion,
    EstadoEvaluacion,
    TipoDocumentoAcademico,
    QrCornerPosition,
    EstadoVisibilidadArchivo,
} from '@core/types/database.types';
import {
    AlertCircleIcon,
    DownloadIcon,
    Trash2Icon,
    SparklesIcon,
    CircleCheckIcon,
} from '@components/icons/react/Icons';
import { Modal } from '@components/ui/Modal';
import { FileMetadataForm } from './FileMetadataForm';
import { EvaluationVisibilityPromptModal } from './EvaluationVisibilityPromptModal';

interface FileSettingsModalProps {
    file: Archivo | null;
    isOpen: boolean;
    onClose: () => void;
    onUpdated: (updated: Archivo) => void;
    evaluationEstado?: EstadoEvaluacion;
    onEvaluationPublished?: (updatedEval: Evaluacion) => void;
    onDownload?: (file: Archivo) => void;
    onDeleteClick?: (file: Archivo) => void;
    onToggleFeatured?: (file: Archivo) => Promise<void>;
    isDownloading?: boolean;
    isTogglingFeatured?: boolean;
}

export const FileSettingsModal: React.FC<FileSettingsModalProps> = ({
    file,
    isOpen,
    onClose,
    onUpdated,
    evaluationEstado,
    onEvaluationPublished,
    onDownload,
    onDeleteClick,
    onToggleFeatured,
    isDownloading = false,
    isTogglingFeatured = false,
}) => {
    const [nombre, setNombre] = useState('');
    const [tipoDoc, setTipoDoc] = useState<TipoDocumentoAcademico>('DOCUMENTO');
    const [visibilidad, setVisibilidad] = useState<EstadoVisibilidadArchivo>('OCULTO');
    const [scheduledDate, setScheduledDate] = useState('');
    const [injectQr, setInjectQr] = useState(false);
    const [qrPosition, setQrPosition] = useState<QrCornerPosition>('TOP_RIGHT');
    const [loading, setLoading] = useState(false);
    const [showEvalPrompt, setShowEvalPrompt] = useState(false);

    const isPdf = file ? (file.tipo_mime.includes('pdf') || file.nombre.toLowerCase().endsWith('.pdf')) : false;

    const initialVisibilidad: EstadoVisibilidadArchivo = file
        ? file.estado_visibilidad || (file.fecha_disponibilidad ? 'PROGRAMADO' : 'VISIBLE')
        : 'OCULTO';

    const initialScheduledDate = file?.fecha_disponibilidad
        ? (() => {
              const d = new Date(file.fecha_disponibilidad);
              return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
          })()
        : '';

    const visibilityChanged =
        visibilidad !== initialVisibilidad ||
        (visibilidad === 'PROGRAMADO' && scheduledDate !== initialScheduledDate);

    useEffect(() => {
        if (file) {
            setNombre(file.nombre);
            setTipoDoc(file.tipo_documento);
            setInjectQr(file.qr_inyectado ?? false);
            setQrPosition('TOP_RIGHT');
            setShowEvalPrompt(false);

            const initVis: EstadoVisibilidadArchivo =
                file.estado_visibilidad || (file.fecha_disponibilidad ? 'PROGRAMADO' : 'VISIBLE');
            setVisibilidad(initVis);

            if (file.fecha_disponibilidad) {
                const d = new Date(file.fecha_disponibilidad);
                const isoString = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
                setScheduledDate(isoString);
            } else {
                setScheduledDate('');
            }
        }
    }, [file]);

    const executeUpdate = async (publishEvaluationFirst: boolean) => {
        if (!file) return;

        setLoading(true);

        try {
            if (publishEvaluationFirst) {
                const updatedEval = await EvaluationService.setEvaluationVisibility(
                    file.ref_evaluacion,
                    'VISIBLE',
                    'DOCENTE_MANUAL'
                );
                onEvaluationPublished?.(updatedEval);
            }

            const fechaDisponibilidad =
                visibilidad === 'PROGRAMADO' && scheduledDate
                    ? new Date(scheduledDate).toISOString()
                    : null;
            const evalUrl = `${window.location.origin}/e/${file.ref_evaluacion}?src=qr`;

            // 1. Si es PDF y cambió el estado de inyección QR o se solicita re-procesar
            let currentFile = file;
            if (isPdf && (injectQr !== file.qr_inyectado || injectQr)) {
                currentFile = await FileService.reprocessPdfQr({
                    file,
                    evalUrl,
                    injectQr,
                    position: qrPosition,
                });
            }

            // 2. Actualizar metadatos sin tocar estado_visibilidad
            let updated = await FileService.updateFileMetadata(file.id, {
                nombre,
                tipo_documento: tipoDoc,
                qr_inyectado: injectQr,
            });

            // 3. Actualizar visibilidad en query separada solo si cambió o si se publicó la evaluación
            if (visibilityChanged || publishEvaluationFirst) {
                updated = await FileService.updateFileVisibility(file.id, visibilidad, fechaDisponibilidad);
            }

            feedback.success('Configuración guardada', `Se actualizaron los parámetros de "${updated.nombre}".`);
            setShowEvalPrompt(false);
            onUpdated({ ...currentFile, ...updated });
            onClose();
        } catch (err: any) {
            feedback.error('Error al guardar configuración', err.message || 'No se pudo actualizar el archivo.');
        } finally {
            setLoading(false);
        }
    };

    const handleUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!file) return;

        if (visibilidad === 'PROGRAMADO') {
            if (!scheduledDate) {
                feedback.error('Fecha requerida', 'Debes seleccionar una fecha y hora para programar la publicación del archivo.');
                return;
            }
            if (new Date(scheduledDate).getTime() <= Date.now()) {
                feedback.error('Fecha inválida', 'La fecha y hora programada debe ser estrictamente futura.');
                return;
            }
        }

        if (visibilityChanged && visibilidad === 'VISIBLE' && evaluationEstado === 'OCULTO') {
            setShowEvalPrompt(true);
            return;
        }

        await executeUpdate(false);
    };

    const handleConfirmPublishBoth = async () => {
        await executeUpdate(true);
    };

    return (
        <>
            <Modal
                isOpen={isOpen}
                onClose={onClose}
                title="Configurar Documento"
                maxWidth="md"
            >
                <form onSubmit={handleUpdate} className="p-6 flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="edit-file-name" className="text-sm font-semibold text-heading">
                            Nombre del Archivo
                            <span className="text-error"> *</span>
                        </label>
                        <input
                            type="text"
                            id="edit-file-name"
                            className="bg-surface border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            value={nombre}
                            onChange={(e) => setNombre(e.target.value)}
                            required
                            disabled={loading}
                        />
                    </div>

                    <FileMetadataForm
                        tipoDoc={tipoDoc}
                        onTipoDocChange={setTipoDoc}
                        visibilidad={visibilidad}
                        onVisibilidadChange={setVisibilidad}
                        scheduledDate={scheduledDate}
                        onScheduledDateChange={setScheduledDate}
                        isPdf={isPdf}
                        injectQr={injectQr}
                        onInjectQrChange={setInjectQr}
                        qrPosition={qrPosition}
                        onQrPositionChange={setQrPosition}
                        disabled={loading}
                    />

                    {visibilidad === 'VISIBLE' && evaluationEstado === 'OCULTO' && (
                        <div className="bg-warning-bg border border-warning-border text-warning text-xs px-3.5 py-2.5 rounded-xl flex items-start gap-2 animate-in fade-in duration-100">
                            <AlertCircleIcon size={15} className="text-warning shrink-0 mt-0.5" />
                            <span>
                                {visibilityChanged ? (
                                    <>
                                        La evaluación está actualmente <strong>Oculta</strong>. Al guardar el archivo como visible, se solicitará hacer visible la evaluación.
                                    </>
                                ) : (
                                    <>
                                        La evaluación está actualmente <strong>Oculta</strong>; este archivo permanecerá retenido para estudiantes hasta que publiques la evaluación.
                                    </>
                                )}
                            </span>
                        </div>
                    )}

                    {/* Acciones y Gestión de Material Oficial */}
                    {file && (
                        <div className="pt-3 border-t border-border/60 flex flex-col gap-3">
                            {/* Material Oficial Destacado (solo para Documento o Instrumento) */}
                            {(tipoDoc === 'DOCUMENTO' || tipoDoc === 'INSTRUMENTO') && onToggleFeatured && (
                                <div className="flex items-center justify-between p-3 rounded-xl bg-secondary/50 border border-border">
                                    <div className="flex items-center gap-2.5 min-w-0 pr-2">
                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${file.es_destacado ? 'bg-warning-bg text-warning' : 'bg-surface text-neutral border border-border'}`}>
                                            <SparklesIcon size={16} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-heading">Material Oficial Destacado</p>
                                            <p className="text-[11px] text-neutral truncate">
                                                {tipoDoc === 'DOCUMENTO'
                                                    ? 'Documento oficial prioritario de la evaluación'
                                                    : 'Pauta o rúbrica oficial destacada para estudiantes'}
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        disabled={isTogglingFeatured || loading}
                                        onClick={async () => {
                                            if (file) {
                                                await onToggleFeatured(file);
                                            }
                                        }}
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer shrink-0 disabled:opacity-50 ${
                                            file.es_destacado
                                                ? 'bg-warning-bg text-warning border-warning-border hover:bg-warning-bg/80'
                                                : 'bg-surface text-heading border-border hover:bg-secondary'
                                        }`}
                                    >
                                        {file.es_destacado ? (
                                            <>
                                                <CircleCheckIcon size={13} />
                                                <span>Destacado</span>
                                            </>
                                        ) : (
                                            <>
                                                <SparklesIcon size={13} />
                                                <span>Hacer Destacado</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            )}

                            {/* Acciones Rápidas: Descargar y Eliminar */}
                            <div className="flex items-center justify-between gap-2 pt-1">
                                <span className="text-xs font-medium text-neutral">Acciones del archivo:</span>
                                <div className="flex items-center gap-2">
                                    {(file.origen === 'MANUAL' || file.storage_path?.startsWith('http')) ? null : onDownload && (
                                        <button
                                            type="button"
                                            disabled={isDownloading || loading}
                                            onClick={() => onDownload(file)}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-surface hover:bg-secondary text-heading border border-border transition-colors cursor-pointer disabled:opacity-50"
                                        >
                                            <DownloadIcon size={14} />
                                            <span>Descargar Original</span>
                                        </button>
                                    )}
                                    {onDeleteClick && (
                                        <button
                                            type="button"
                                            disabled={loading}
                                            onClick={() => {
                                                onClose();
                                                onDeleteClick(file);
                                            }}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-error-bg text-error hover:bg-error/20 border border-error-border transition-colors cursor-pointer disabled:opacity-50"
                                        >
                                            <Trash2Icon size={14} />
                                            <span>Eliminar Archivo</span>
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="flex justify-end items-center gap-3 pt-4 border-t border-border/60">
                        <button
                            type="button"
                            onClick={onClose}
                            className="btn btn-secondary btn-sm"
                            disabled={loading}
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            className="btn btn-primary btn-sm"
                            disabled={loading}
                        >
                            {loading ? 'Guardando...' : 'Guardar'}
                        </button>
                    </div>
                </form>
            </Modal>

            <EvaluationVisibilityPromptModal
                isOpen={showEvalPrompt}
                fileName={nombre.trim() || file?.nombre}
                isLoading={loading}
                onConfirmPublishBoth={handleConfirmPublishBoth}
                onCancel={() => setShowEvalPrompt(false)}
            />
        </>
    );
};
