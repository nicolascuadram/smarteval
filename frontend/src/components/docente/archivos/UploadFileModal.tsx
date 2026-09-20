import React, { useState } from 'react';
import { FileService } from '../../../services/FileService';
import { AuthService } from '../../../services/AuthService';
import { ContextService } from '../../../services/ContextService';
import { feedback } from '../../../utils/feedback';
import type { Archivo, TipoDocumentoAcademico, QrCornerPosition } from '../../../types/database.types';
import { PDFIcon, VideoIcon } from '../../icons/react/Icons';
import { Modal } from '../../ui/Modal';
import { FileMetadataForm } from './FileMetadataForm';

interface UploadFileModalProps {
    evalId: string;
    userId: string;
    isOpen: boolean;
    onClose: () => void;
    onUploaded: (newFile: Archivo) => void;
}

export const UploadFileModal: React.FC<UploadFileModalProps> = ({
    evalId,
    userId,
    isOpen,
    onClose,
    onUploaded,
}) => {
    const [tab, setTab] = useState<'file' | 'link'>('file');

    // Estado para Archivo físico
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [customName, setCustomName] = useState('');
    const [tipoDoc, setTipoDoc] = useState<TipoDocumentoAcademico>('DOCUMENTO');
    const [isScheduled, setIsScheduled] = useState(false);
    const [scheduledDate, setScheduledDate] = useState('');
    const [injectQr, setInjectQr] = useState(false);
    const [qrPosition, setQrPosition] = useState<QrCornerPosition>('TOP_RIGHT');
    const [isContextoIa, setIsContextoIa] = useState(true);

    // Estado para Enlace externo
    const [linkName, setLinkName] = useState('');
    const [linkUrl, setLinkUrl] = useState('');

    const [loading, setLoading] = useState(false);

    const isPdf = selectedFile ? (selectedFile.type === 'application/pdf' || selectedFile.name.toLowerCase().endsWith('.pdf')) : false;

    const handleFileSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedFile) {
            feedback.error('Archivo no seleccionado', 'Por favor selecciona un archivo para subir.');
            return;
        }

        setLoading(true);

        try {
            let activeUserId = userId;
            if (!activeUserId) {
                const profile = await AuthService.getUserProfile();
                if (profile) {
                    activeUserId = profile.id;
                } else {
                    feedback.error('Sesión requerida', 'Debes iniciar sesión con tu cuenta institucional para subir archivos.');
                    setLoading(false);
                    return;
                }
            }

            const fechaDisponibilidad = isScheduled && scheduledDate ? new Date(scheduledDate).toISOString() : null;
            const evalUrl = `${window.location.origin}/e/${evalId}`;

            const newFile = await FileService.uploadPhysicalFile(selectedFile, {
                ref_evaluacion: evalId,
                ref_gestor: activeUserId,
                tipo_documento: tipoDoc,
                customName: customName.trim() || undefined,
                fecha_disponibilidad: fechaDisponibilidad,
                qr_inyectado: injectQr,
                qr_position: qrPosition,
                evalUrl,
                es_contexto_ia: isContextoIa,
            });

            if (injectQr) {
                feedback.success('¡Archivo subido con éxito!', `"${newFile.nombre}" subido con código QR inyectado.`);
            } else {
                feedback.success('¡Archivo subido con éxito!', `"${newFile.nombre}" ya está disponible en la evaluación.`);
            }

            if (isContextoIa) {
                ContextService.indexFile(newFile.id, evalId).catch((err) => {
                    console.warn('[ContextService] Notificación de indexación:', err.message);
                });
            }

            onUploaded(newFile);
            onClose();
            // Reset
            setSelectedFile(null);
            setCustomName('');
            setIsScheduled(false);
            setScheduledDate('');
            setInjectQr(false);
            setQrPosition('TOP_RIGHT');
        } catch (err: any) {
            feedback.error('Error al subir archivo', err.message || 'Error al subir el archivo.');
        } finally {
            setLoading(false);
        }
    };

    const handleLinkSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            let activeUserId = userId;
            if (!activeUserId) {
                const profile = await AuthService.getUserProfile();
                if (profile) {
                    activeUserId = profile.id;
                } else {
                    feedback.error('Sesión requerida', 'Debes iniciar sesión con tu cuenta institucional para registrar videos.');
                    setLoading(false);
                    return;
                }
            }

            const fechaDisponibilidad = isScheduled && scheduledDate ? new Date(scheduledDate).toISOString() : null;

            const newFile = await FileService.registerExternalMedia({
                ref_evaluacion: evalId,
                ref_gestor: activeUserId,
                nombre: linkName,
                url: linkUrl,
                tipo_documento: 'APOYO',
                fecha_disponibilidad: fechaDisponibilidad,
                es_contexto_ia: isContextoIa,
            });

            if (isContextoIa) {
                ContextService.indexFile(newFile.id, evalId).catch((err) => {
                    console.warn('[ContextService] Notificación de indexación:', err.message);
                });
            }

            feedback.success('Enlace registrado', `El recurso multimedia "${newFile.nombre}" se agregó correctamente.`);
            onUploaded(newFile);
            onClose();
            setLinkName('');
            setLinkUrl('');
            setIsScheduled(false);
            setScheduledDate('');
        } catch (err: any) {
            feedback.error('Error al registrar enlace', err.message || 'Error al registrar el enlace.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Nuevo Archivo"
            maxWidth="lg"
        >
            <div className="flex flex-col">
                {/* Tabs */}
                <div className="flex p-1 border-b border-border bg-white">
                    <button
                        onClick={() => setTab('file')}
                        type="button"
                        className={`flex-1 py-2 text-xs font-bold flex items-center justify-center gap-2 rounded-lg border-2 transition-all cursor-pointer focus:outline-none ${tab === 'file'
                            ? 'border-primary text-primary bg-tertiary'
                            : 'border-transparent text-placeholder hover:text-heading'
                            }`}
                    >
                        <PDFIcon size={16} />
                        <span>Subir Archivo</span>
                    </button>
                    <button
                        onClick={() => setTab('link')}
                        type="button"
                        className={`flex-1 py-2 text-xs font-bold flex items-center justify-center gap-2 rounded-lg border-2 transition-all cursor-pointer focus:outline-none ${tab === 'link'
                            ? 'border-primary text-primary bg-tertiary'
                            : 'border-transparent text-placeholder hover:text-heading'
                            }`}
                    >
                        <VideoIcon size={16} />
                        <span>Enlace Video</span>
                    </button>
                </div>

                {!userId && (
                    <div className="mx-6 mt-4 bg-amber-50 border border-amber-200 text-amber-800 text-xs px-3.5 py-2.5 rounded-xl flex items-center justify-between">
                        <span>Inicia sesión con tu cuenta para subir archivos a la evaluación.</span>
                        <a href="/auth" className="font-bold underline ml-2 shrink-0">Iniciar Sesión</a>
                    </div>
                )}

                {tab === 'file' ? (
                    <form onSubmit={handleFileSubmit} className="p-6 flex flex-col gap-4">
                        {/* Selector de Archivo */}
                        <div className="flex flex-col gap-1.5">
                            <label className="text-sm font-semibold text-heading">
                                Archivo
                                <span className="text-error"> *</span>
                            </label>
                            <input
                                type="file"
                                accept=".pdf,.png,.jpg,.jpeg,.mp3,.mp4"
                                onChange={(e) => {
                                    const f = e.target.files?.[0] || null;
                                    setSelectedFile(f);
                                    if (f && !customName) {
                                        setCustomName(f.name);
                                    }
                                }}
                                className="bg-white border border-border rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary file:mr-4 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-primary file:text-white hover:file:bg-primary/90 cursor-pointer"
                                required
                                disabled={loading}
                            />
                            <span className="text-[11px] text-placeholder">
                                Formatos admitidos: PDF, imágenes JPG/PNG, audio MP3 o video MP4 (Máx 50MB).
                            </span>
                        </div>

                        {/* Nombre descriptivo */}
                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="custom-name" className="text-sm font-semibold text-heading">
                                Nombre del Archivo
                                <span className="text-error"> *</span>
                            </label>
                            <input
                                type="text"
                                id="custom-name"
                                placeholder="Ej: Prueba 1 Biología 2024-1.pdf"
                                className="bg-white border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                value={customName}
                                onChange={(e) => setCustomName(e.target.value)}
                                required
                                disabled={loading}
                            />
                        </div>

                        {/* Componente modular de metadatos (Tipo, disponibilidad, QR) */}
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

                        {/* Botones */}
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
                                {loading ? 'Subiendo...' : 'Subir Archivo'}
                            </button>
                        </div>
                    </form>
                ) : (
                    <form onSubmit={handleLinkSubmit} className="p-6 flex flex-col gap-4">
                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="link-name" className="text-sm font-semibold text-heading">
                                Nombre del Video
                                <span className="text-error"> *</span>
                            </label>
                            <input
                                type="text"
                                id="link-name"
                                placeholder="Ej: Video Explicativo"
                                className="bg-white border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                value={linkName}
                                onChange={(e) => setLinkName(e.target.value)}
                                required
                                disabled={loading}
                            />
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="link-url" className="text-sm font-semibold text-heading">
                                URL del Video (YouTube o Vimeo)
                                <span className="text-error"> *</span>
                            </label>
                            <input
                                type="url"
                                id="link-url"
                                placeholder="https://www.youtube.com/watch?v=..."
                                className="bg-white border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                value={linkUrl}
                                onChange={(e) => setLinkUrl(e.target.value)}
                                required
                                disabled={loading}
                            />
                        </div>

                        {/* Programación de disponibilidad */}
                        <div className="flex flex-col gap-2 pt-4 border-t border-border/60">
                            <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-heading">
                                <input
                                    type="checkbox"
                                    checked={isScheduled}
                                    onChange={(e) => setIsScheduled(e.target.checked)}
                                    className="rounded border-border text-primary focus:ring-primary w-4 h-4 cursor-pointer"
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
                                    El enlace será inmediatamente visible para los estudiantes.
                                </span>
                            )}
                        </div>

                        {/* Contexto IA para enlace */}
                        <div className="flex flex-col gap-2 pt-4 border-t border-border/60">
                            <label className="flex items-start gap-2.5 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={isContextoIa}
                                    onChange={(e) => setIsContextoIa(e.target.checked)}
                                    className="rounded border-border text-primary focus:ring-primary w-4 h-4 mt-0.5 cursor-pointer"
                                    disabled={loading}
                                />
                                <div className="flex flex-col">
                                    <span className="text-xs font-semibold text-heading flex items-center gap-1.5">
                                        Indexar como Contexto para IA
                                        <span className="text-[10px] px-1.5 py-0.2 rounded-full font-bold bg-primary/10 text-primary uppercase">
                                            RAG
                                        </span>
                                    </span>
                                    <span className="text-[11px] text-placeholder mt-0.5 leading-tight">
                                        Si es un video de YouTube con subtítulos, serán procesados por el asistente de IA.
                                    </span>
                                </div>
                            </label>
                        </div>

                        {/* Botones */}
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
                                {loading ? 'Subiendo...' : 'Subir Enlace'}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </Modal>
    );
};
