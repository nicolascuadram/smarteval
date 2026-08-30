import React, { useState, useEffect } from 'react';
import { FileService } from '../../../services/FileService';
import type { Archivo, TipoDocumentoAcademico, QrCornerPosition } from '../../../types/database.types';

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
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const isPdf = file ? (file.tipo_mime.includes('pdf') || file.nombre.toLowerCase().endsWith('.pdf')) : false;

    useEffect(() => {
        if (file) {
            setNombre(file.nombre);
            setTipoDoc(file.tipo_documento);
            setInjectQr(file.qr_inyectado ?? false);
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
            setError(null);
        }
    }, [file]);

    if (!isOpen || !file) return null;

    const handleUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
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

            // 2. Actualizar los demás metadatos (nombre, tipo, fecha)
            const updated = await FileService.updateFile(file.id, {
                nombre,
                tipo_documento: tipoDoc,
                fecha_disponibilidad: fechaDisponibilidad,
                qr_inyectado: injectQr,
            });

            onUpdated({ ...currentFile, ...updated });
            onClose();
        } catch (err: any) {
            setError(err.message || 'Error al actualizar el archivo.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-background rounded-2xl border border-border shadow-xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-150">
                <div className="bg-white flex items-center justify-between px-6 py-4 border-b border-border">
                    <h2 className="text-lg font-bold text-heading">Configurar Archivo</h2>
                </div>

                <form onSubmit={handleUpdate} className="p-6 flex flex-col gap-4">
                    {error && (
                        <div className="bg-red-50 border border-red-200 text-error text-xs px-3.5 py-2.5 rounded-xl">
                            {error}
                        </div>
                    )}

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

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="edit-file-tipo" className="text-sm font-semibold text-heading">
                            Tipo de Documento
                            <span className="text-error"> *</span>
                        </label>
                        <select
                            id="edit-file-tipo"
                            value={tipoDoc}
                            onChange={(e) => setTipoDoc(e.target.value as TipoDocumentoAcademico)}
                            className="bg-white border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            required
                            disabled={loading}
                        >
                            <option value="DOCUMENTO">Documento (Prueba, Tarea, Laboratorio)</option>
                            <option value="INSTRUMENTO">Instrumento (Rúbrica, Pauta, Solucionario)</option>
                            <option value="APOYO">Apoyo (Lectura, Video, Diapositiva)</option>
                        </select>
                    </div>

                    {/* Programación de disponibilidad */}
                    <div className="flex flex-col gap-2 pt-4 border-t border-border/60">
                        <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-heading">
                            <input
                                type="checkbox"
                                checked={isScheduled}
                                onChange={(e) => setIsScheduled(e.target.checked)}
                                className="rounded border-border text-primary focus:ring-primary w-4 h-4"
                                disabled={loading}
                            />
                            <span>Configurar Disponibilidad</span>
                        </label>

                        {isScheduled && (
                            <input
                                type="datetime-local"
                                value={scheduledDate}
                                onChange={(e) => setScheduledDate(e.target.value)}
                                className="bg-white border border-border rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                required={isScheduled}
                                disabled={loading}
                            />
                        )}
                        {!isScheduled && (
                            <span className="text-[11px] text-placeholder">
                                El archivo será inmediatamente visible para los estudiantes.
                            </span>
                        )}
                    </div>

                    {/* Reconfiguración de QR (Solo para PDFs) */}
                    {isPdf && (
                        <div className="flex flex-col gap-2.5 pt-4 border-t border-border/60">
                            <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-heading">
                                <input
                                    type="checkbox"
                                    id="edit-qr-inject"
                                    checked={injectQr}
                                    onChange={(e) => setInjectQr(e.target.checked)}
                                    className="rounded border-border text-primary focus:ring-primary w-4 h-4"
                                    disabled={loading}
                                />
                                <span>Inyectar código QR de acceso en el PDF</span>
                            </label>

                            {injectQr && (
                                <div className="bg-tertiary/60 p-3 rounded-xl border border-border/60 flex flex-col gap-2 animate-in fade-in duration-100">
                                    <label className="text-[11px] font-bold text-neutral uppercase tracking-wider">
                                        Posición del Código QR (Página 1)
                                    </label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {[
                                            { id: 'TOP_RIGHT', label: 'Superior Derecha' },
                                            { id: 'TOP_LEFT', label: 'Superior Izquierda' },
                                            { id: 'BOTTOM_RIGHT', label: 'Inferior Derecha' },
                                            { id: 'BOTTOM_LEFT', label: 'Inferior Izquierda' },
                                        ].map((pos) => (
                                            <button
                                                key={pos.id}
                                                type="button"
                                                onClick={() => setQrPosition(pos.id as QrCornerPosition)}
                                                className={`px-3 py-2 text-xs rounded-lg border text-left font-medium transition-all cursor-pointer ${
                                                    qrPosition === pos.id
                                                        ? 'border-primary bg-primary/10 text-primary font-bold shadow-2xs'
                                                        : 'border-border bg-white text-neutral hover:text-heading hover:bg-neutral/5'
                                                }`}
                                            >
                                                {pos.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="flex justify-end items-center gap-3 pt-2">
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
            </div>
        </div>
    );
};
