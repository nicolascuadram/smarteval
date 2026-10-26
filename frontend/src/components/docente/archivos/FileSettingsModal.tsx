import React, { useState, useEffect } from 'react';
import { FileService } from '../../../services/FileService';
import { EvaluationService } from '../../../services/EvaluationService';
import { feedback } from '../../../utils/feedback';
import type {
    Archivo,
    Evaluacion,
    EstadoEvaluacion,
    TipoDocumentoAcademico,
    QrCornerPosition,
    EstadoVisibilidadArchivo,
} from '../../../types/database.types';
import { AlertCircleIcon } from '../../icons/react/Icons';
import { Modal } from '../../ui/Modal';
import { FileMetadataForm } from './FileMetadataForm';
import { EvaluationVisibilityPromptModal } from './EvaluationVisibilityPromptModal';

interface FileSettingsModalProps {
    file: Archivo | null;
    isOpen: boolean;
    onClose: () => void;
    onUpdated: (updated: Archivo) => void;
    evaluationEstado?: EstadoEvaluacion;
    onEvaluationPublished?: (updatedEval: Evaluacion) => void;
}

export const FileSettingsModal: React.FC<FileSettingsModalProps> = ({
    file,
    isOpen,
    onClose,
    onUpdated,
    evaluationEstado,
    onEvaluationPublished,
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

    useEffect(() => {
        if (file) {
            setNombre(file.nombre);
            setTipoDoc(file.tipo_documento);
            setInjectQr(file.qr_inyectado ?? false);
            setQrPosition('TOP_RIGHT');
            setShowEvalPrompt(false);

            const initialVisibilidad: EstadoVisibilidadArchivo =
                file.estado_visibilidad || (file.fecha_disponibilidad ? 'PROGRAMADO' : 'VISIBLE');
            setVisibilidad(initialVisibilidad);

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
            const evalUrl = `${window.location.origin}/e/${file.ref_evaluacion}`;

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

            // 2. Actualizar los demás metadatos (nombre, tipo, visibilidad, fecha)
            const updated = await FileService.updateFile(file.id, {
                nombre,
                tipo_documento: tipoDoc,
                estado_visibilidad: visibilidad,
                fecha_disponibilidad: fechaDisponibilidad,
                qr_inyectado: injectQr,
            });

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

        if (visibilidad === 'PROGRAMADO' && !scheduledDate) {
            feedback.error('Fecha requerida', 'Debes seleccionar una fecha y hora para programar la publicación del archivo.');
            return;
        }

        if (visibilidad === 'VISIBLE' && evaluationEstado === 'OCULTO') {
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
                            className="bg-white border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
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
                        <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs px-3.5 py-2.5 rounded-xl flex items-start gap-2 animate-in fade-in duration-100">
                            <AlertCircleIcon size={15} className="text-amber-600 shrink-0 mt-0.5" />
                            <span>
                                La evaluación está actualmente <strong>Oculta</strong>. Al guardar el archivo como visible, se solicitará hacer visible la evaluación.
                            </span>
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
