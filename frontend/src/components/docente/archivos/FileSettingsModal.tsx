import React, { useState, useEffect } from 'react';
import { FileService } from '../../../services/FileService';
import { ContextService } from '../../../services/ContextService';
import { feedback } from '../../../utils/feedback';
import type { Archivo, TipoDocumentoAcademico, QrCornerPosition } from '../../../types/database.types';
import { Modal } from '../../ui/Modal';
import { FileMetadataForm } from './FileMetadataForm';

interface FileSettingsModalProps {
    file: Archivo | null;
    isOpen: boolean;
    onClose: () => void;
    onUpdated: (updated: Archivo) => void;
}

export const FileSettingsModal: React.FC<FileSettingsModalProps> = ({
    file,
    isOpen,
    onClose,
    onUpdated,
}) => {
    const [nombre, setNombre] = useState('');
    const [tipoDoc, setTipoDoc] = useState<TipoDocumentoAcademico>('DOCUMENTO');
    const [isScheduled, setIsScheduled] = useState(false);
    const [scheduledDate, setScheduledDate] = useState('');
    const [injectQr, setInjectQr] = useState(false);
    const [qrPosition, setQrPosition] = useState<QrCornerPosition>('TOP_RIGHT');
    const [isContextoIa, setIsContextoIa] = useState(false);
    const [loading, setLoading] = useState(false);

    const isPdf = file ? (file.tipo_mime.includes('pdf') || file.nombre.toLowerCase().endsWith('.pdf')) : false;

    useEffect(() => {
        if (file) {
            setNombre(file.nombre);
            setTipoDoc(file.tipo_documento);
            setInjectQr(file.qr_inyectado ?? false);
            setIsContextoIa(file.es_contexto_ia ?? false);
            setQrPosition('TOP_RIGHT');

            if (file.fecha_disponibilidad) {
                setIsScheduled(true);
                const d = new Date(file.fecha_disponibilidad);
                const isoString = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
                setScheduledDate(isoString);
            } else {
                setIsScheduled(false);
                setScheduledDate('');
            }
        }
    }, [file]);

    const handleUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!file) return;
        setLoading(true);

        try {
            const fechaDisponibilidad = isScheduled && scheduledDate ? new Date(scheduledDate).toISOString() : null;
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

            // 2. Actualizar los demás metadatos (nombre, tipo, fecha, contexto IA)
            const updated = await FileService.updateFile(file.id, {
                nombre,
                tipo_documento: tipoDoc,
                fecha_disponibilidad: fechaDisponibilidad,
                qr_inyectado: injectQr,
                es_contexto_ia: isContextoIa,
            });

            // 3. Si cambió la configuración de contexto IA, gatillar indexación o desindexación
            if (isContextoIa !== file.es_contexto_ia) {
                if (isContextoIa) {
                    ContextService.indexFile(file.id, file.ref_evaluacion).catch((err) => {
                        console.warn('[ContextService] Error al solicitar indexación:', err.message);
                    });
                } else {
                    ContextService.unindexFile(file.id).catch((err) => {
                        console.warn('[ContextService] Error al solicitar desindexación:', err.message);
                    });
                }
            }

            feedback.success('Configuración guardada', `Se actualizaron los parámetros de "${updated.nombre}".`);
            onUpdated({ ...currentFile, ...updated });
            onClose();
        } catch (err: any) {
            feedback.error('Error al guardar configuración', err.message || 'No se pudo actualizar el archivo.');
        } finally {
            setLoading(false);
        }
    };

    return (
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
                    isScheduled={isScheduled}
                    onIsScheduledChange={setIsScheduled}
                    scheduledDate={scheduledDate}
                    onScheduledDateChange={setScheduledDate}
                    isPdf={isPdf}
                    injectQr={injectQr}
                    onInjectQrChange={setInjectQr}
                    qrPosition={qrPosition}
                    onQrPositionChange={setQrPosition}
                    isContextoIa={isContextoIa}
                    onIsContextoIaChange={setIsContextoIa}
                    disabled={loading}
                />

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
    );
};
