import React, { useState } from 'react';
import { FileService } from '@services/FileService';
import { EvaluationService } from '@services/EvaluationService';
import { AuthService } from '@services/AuthService';
import { feedback } from '@core/utils/feedback';
import type {
    Archivo,
    Evaluacion,
    EstadoEvaluacion,
    TipoDocumentoAcademico,
    QrCornerPosition,
    EstadoVisibilidadArchivo,
} from '@core/types/database.types';
import { PDFIcon, VideoIcon, EyeOffIcon, EyeIcon, ClockIcon, AlertCircleIcon } from '@components/icons/react/Icons';
import { Modal } from '@components/ui/Modal';
import { FileMetadataForm } from './FileMetadataForm';
import { EvaluationVisibilityPromptModal } from './EvaluationVisibilityPromptModal';

interface UploadFileModalProps {
    evalId: string;
    userId: string;
    isOpen: boolean;
    onClose: () => void;
    onUploaded: (newFile: Archivo) => void;
    evaluationEstado?: EstadoEvaluacion;
    onEvaluationPublished?: (updatedEval: Evaluacion) => void;
}

export const UploadFileModal: React.FC<UploadFileModalProps> = ({
    evalId,
    userId,
    isOpen,
    onClose,
    onUploaded,
    evaluationEstado,
    onEvaluationPublished,
}) => {
    const [tab, setTab] = useState<'file' | 'link'>('file');

    // Estado para Archivo físico y visibilidad compartida
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [customName, setCustomName] = useState('');
    const [tipoDoc, setTipoDoc] = useState<TipoDocumentoAcademico>('DOCUMENTO');
    const [visibilidad, setVisibilidad] = useState<EstadoVisibilidadArchivo>('OCULTO');
    const [scheduledDate, setScheduledDate] = useState('');
    const [injectQr, setInjectQr] = useState(false);
    const [qrPosition, setQrPosition] = useState<QrCornerPosition>('TOP_RIGHT');

    // Estado para Enlace externo
    const [linkName, setLinkName] = useState('');
    const [linkUrl, setLinkUrl] = useState('');

    const [loading, setLoading] = useState(false);
    const [showEvalPrompt, setShowEvalPrompt] = useState(false);

    const isPdf = selectedFile ? (selectedFile.type === 'application/pdf' || selectedFile.name.toLowerCase().endsWith('.pdf')) : false;

    const executeFileUpload = async (publishEvaluationFirst: boolean) => {
        if (!selectedFile) return;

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

            if (publishEvaluationFirst) {
                const updatedEval = await EvaluationService.setEvaluationVisibility(evalId, 'VISIBLE', 'DOCENTE_MANUAL');
                onEvaluationPublished?.(updatedEval);
            }

            const fechaDisponibilidad = visibilidad === 'PROGRAMADO' && scheduledDate ? new Date(scheduledDate).toISOString() : null;
            const evalUrl = `${window.location.origin}/e/${evalId}?src=qr`;

            const newFile = await FileService.uploadPhysicalFile(selectedFile, {
                ref_evaluacion: evalId,
                ref_gestor: activeUserId,
                tipo_documento: tipoDoc,
                customName: customName.trim() || undefined,
                estado_visibilidad: visibilidad,
                fecha_disponibilidad: fechaDisponibilidad,
                qr_inyectado: injectQr,
                qr_position: qrPosition,
                evalUrl,
            });

            const estadoMsg =
                visibilidad === 'OCULTO'
                    ? 'guardado como oculto (privado).'
                    : visibilidad === 'PROGRAMADO'
                    ? 'programado para su liberación automática.'
                    : 'publicado y visible para los estudiantes.';

            if (injectQr) {
                feedback.success('¡Archivo subido con éxito!', `"${newFile.nombre}" subido con código QR inyectado y ${estadoMsg}`);
            } else {
                feedback.success('¡Archivo subido con éxito!', `"${newFile.nombre}" fue ${estadoMsg}`);
            }

            setShowEvalPrompt(false);
            onUploaded(newFile);
            onClose();
            // Reset
            setSelectedFile(null);
            setCustomName('');
            setVisibilidad('OCULTO');
            setScheduledDate('');
            setInjectQr(false);
            setQrPosition('TOP_RIGHT');
        } catch (err: any) {
            feedback.error('Error al subir archivo', err.message || 'Error al subir el archivo.');
        } finally {
            setLoading(false);
        }
    };

    const handleFileSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedFile) {
            feedback.error('Archivo no seleccionado', 'Por favor selecciona un archivo para subir.');
            return;
        }

        if (selectedFile.size > 52428800) {
            feedback.error('Archivo demasiado grande', 'El tamaño máximo permitido por archivo es de 50 MB.');
            return;
        }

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

        if (visibilidad === 'VISIBLE' && evaluationEstado === 'OCULTO') {
            setShowEvalPrompt(true);
            return;
        }

        await executeFileUpload(false);
    };

    const executeLinkUpload = async (publishEvaluationFirst: boolean) => {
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

            if (publishEvaluationFirst) {
                const updatedEval = await EvaluationService.setEvaluationVisibility(evalId, 'VISIBLE', 'DOCENTE_MANUAL');
                onEvaluationPublished?.(updatedEval);
            }

            const fechaDisponibilidad = visibilidad === 'PROGRAMADO' && scheduledDate ? new Date(scheduledDate).toISOString() : null;

            const newFile = await FileService.registerExternalMedia({
                ref_evaluacion: evalId,
                ref_gestor: activeUserId,
                nombre: linkName,
                url: linkUrl,
                tipo_documento: 'APOYO',
                estado_visibilidad: visibilidad,
                fecha_disponibilidad: fechaDisponibilidad,
            });

            const estadoMsg =
                visibilidad === 'OCULTO'
                    ? 'se guardó como oculto.'
                    : visibilidad === 'PROGRAMADO'
                    ? 'se programó correctamente.'
                    : 'ya está visible para los estudiantes.';

            feedback.success('Enlace registrado', `El recurso multimedia "${newFile.nombre}" ${estadoMsg}`);
            setShowEvalPrompt(false);
            onUploaded(newFile);
            onClose();
            setLinkName('');
            setLinkUrl('');
            setVisibilidad('OCULTO');
            setScheduledDate('');
        } catch (err: any) {
            feedback.error('Error al registrar enlace', err.message || 'Error al registrar el enlace.');
        } finally {
            setLoading(false);
        }
    };

    const handleLinkSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (visibilidad === 'PROGRAMADO') {
            if (!scheduledDate) {
                feedback.error('Fecha requerida', 'Debes seleccionar una fecha y hora para programar la publicación del enlace.');
                return;
            }
            if (new Date(scheduledDate).getTime() <= Date.now()) {
                feedback.error('Fecha inválida', 'La fecha y hora programada debe ser estrictamente futura.');
                return;
            }
        }

        if (visibilidad === 'VISIBLE' && evaluationEstado === 'OCULTO') {
            setShowEvalPrompt(true);
            return;
        }

        await executeLinkUpload(false);
    };

    const handleConfirmPublishBoth = async () => {
        if (tab === 'file') {
            await executeFileUpload(true);
        } else {
            await executeLinkUpload(true);
        }
    };

    return (
        <>
            <Modal
                isOpen={isOpen}
                onClose={onClose}
                title="Nuevo Archivo"
                maxWidth="lg"
            >
            <div className="flex flex-col">
                {/* Tabs */}
                <div className="flex p-1 border-b border-border bg-surface">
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
                    <div className="mx-6 mt-4 bg-warning-bg border border-warning-border text-warning text-xs px-3.5 py-2.5 rounded-xl flex items-center justify-between">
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
                                onChange={(e) => {
                                    const f = e.target.files?.[0] || null;
                                    if (f && f.size > 52428800) {
                                        e.target.value = '';
                                        setSelectedFile(null);
                                        feedback.error('Archivo demasiado grande', 'El tamaño máximo permitido por archivo es de 50 MB.');
                                        return;
                                    }
                                    setSelectedFile(f);
                                    if (f && !customName) {
                                        setCustomName(f.name);
                                    }
                                }}
                                className="bg-surface border border-border rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary file:mr-4 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-primary file:text-white hover:file:bg-primary-hover cursor-pointer"
                                required
                                disabled={loading}
                            />
                            <span className="text-micro text-placeholder">
                                Se admite cualquier formato de archivo (documentos, presentaciones, hojas de cálculo, código, multimedia, comprimidos, etc. Máx 50MB).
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
                                className="bg-surface border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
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
                                    La evaluación está actualmente <strong>Oculta</strong>. Al guardar el archivo como visible, se solicitará hacer visible la evaluación.
                                </span>
                            </div>
                        )}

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
                                className="bg-surface border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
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
                                className="bg-surface border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                value={linkUrl}
                                onChange={(e) => setLinkUrl(e.target.value)}
                                required
                                disabled={loading}
                            />
                        </div>

                        {/* Visibilidad para Estudiantes */}
                        <div className="flex flex-col gap-2.5 pt-4 border-t border-border/60">
                            <label className="text-sm font-semibold text-heading">
                                Visibilidad para Estudiantes
                            </label>

                            <div className="grid grid-cols-3 gap-1.5 p-1 bg-tertiary/80 border border-border rounded-xl">
                                <button
                                    type="button"
                                    disabled={loading}
                                    onClick={() => setVisibilidad('OCULTO')}
                                    className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                                        visibilidad === 'OCULTO'
                                            ? 'bg-surface text-heading shadow-2xs border border-border font-bold'
                                            : 'text-neutral hover:text-heading border border-transparent'
                                    }`}
                                >
                                    <EyeOffIcon size={14} />
                                    <span>Oculto</span>
                                </button>

                                <button
                                    type="button"
                                    disabled={loading}
                                    onClick={() => setVisibilidad('VISIBLE')}
                                    className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                                        visibilidad === 'VISIBLE'
                                            ? 'bg-success-bg text-success shadow-2xs border border-success-border font-bold'
                                            : 'text-neutral hover:text-heading border border-transparent'
                                    }`}
                                >
                                    <EyeIcon size={14} />
                                    <span>Visible</span>
                                </button>

                                <button
                                    type="button"
                                    disabled={loading}
                                    onClick={() => setVisibilidad('PROGRAMADO')}
                                    className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                                        visibilidad === 'PROGRAMADO'
                                            ? 'bg-warning-bg text-warning shadow-2xs border border-warning-border font-bold'
                                            : 'text-neutral hover:text-heading border border-transparent'
                                    }`}
                                >
                                    <ClockIcon size={14} />
                                    <span>Programado</span>
                                </button>
                            </div>

                            {visibilidad === 'OCULTO' && (
                                <span className="text-micro text-placeholder leading-relaxed">
                                    El archivo permanecerá privado y oculto para los estudiantes hasta que decidas publicarlo.
                                </span>
                            )}

                            {visibilidad === 'VISIBLE' && (
                                <span className="text-micro text-success leading-relaxed font-medium">
                                    El archivo estará disponible de inmediato para los estudiantes y se enviará una notificación.
                                </span>
                            )}

                            {visibilidad === 'VISIBLE' && evaluationEstado === 'OCULTO' && (
                                <div className="bg-warning-bg border border-warning-border text-warning text-xs px-3.5 py-2.5 rounded-xl flex items-start gap-2 animate-in fade-in duration-100">
                                    <AlertCircleIcon size={15} className="text-warning shrink-0 mt-0.5" />
                                    <span>
                                        La evaluación está actualmente <strong>Oculta</strong>. Al guardar el enlace como visible, se solicitará hacer visible la evaluación.
                                    </span>
                                </div>
                            )}

                            {visibilidad === 'PROGRAMADO' && (
                                <div className="flex flex-col gap-2 animate-in fade-in duration-100">
                                    <input
                                        type="datetime-local"
                                        value={scheduledDate}
                                        onChange={(e) => setScheduledDate(e.target.value)}
                                        className="bg-surface border border-border rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                        required
                                        disabled={loading}
                                    />
                                    <span className="text-micro text-placeholder leading-relaxed">
                                        El archivo permanecerá oculto y se revelará automáticamente en la fecha y hora indicadas.
                                    </span>
                                </div>
                            )}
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

            <EvaluationVisibilityPromptModal
                isOpen={showEvalPrompt}
                fileName={tab === 'file' ? (customName.trim() || selectedFile?.name) : linkName.trim()}
                isLoading={loading}
                onConfirmPublishBoth={handleConfirmPublishBoth}
                onCancel={() => setShowEvalPrompt(false)}
            />
        </>
    );
};
