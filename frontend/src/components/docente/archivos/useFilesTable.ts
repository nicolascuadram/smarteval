import React, { useState, useEffect } from 'react';
import { FileService } from '../../../services/FileService';
import { EvaluationService } from '../../../services/EvaluationService';
import { NotificationService } from '../../../services/NotificationService';
import { feedback } from '../../../utils/feedback';
import { supabase } from '../../../utils/supabase';
import type {
    Archivo,
    Evaluacion,
    EstadoEvaluacion,
    TipoDocumentoAcademico,
    EstadoVisibilidadArchivo,
} from '../../../types/database.types';
import { PDFIcon, VideoIcon, FileTextIcon } from '../../icons/react/Icons';

export const useFilesTable = (evalId: string) => {
    const [files, setFiles] = useState<Archivo[]>([]);
    const [evaluation, setEvaluation] = useState<Evaluacion | null>(null);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [tipoFilter, setTipoFilter] = useState<string>('ALL');
    const [estadoFilter, setEstadoFilter] = useState<string>('ALL');
    const [showFilterMenu, setShowFilterMenu] = useState(false);

    // Modales y estados de operación
    const [isUploadOpen, setIsUploadOpen] = useState(false);
    const [settingsFile, setSettingsFile] = useState<Archivo | null>(null);
    const [deletingFile, setDeletingFile] = useState<Archivo | null>(null);
    const [deleteLoading, setDeleteLoading] = useState(false);
    const [downloadingId, setDownloadingId] = useState<string | null>(null);
    const [togglingId, setTogglingId] = useState<string | null>(null);
    const [pendingPublishFile, setPendingPublishFile] = useState<Archivo | null>(null);
    const [publishingBoth, setPublishingBoth] = useState(false);
    const [togglingEvalVisibility, setTogglingEvalVisibility] = useState(false);

    const loadData = async () => {
        try {
            setLoading(true);
            const [fileList, evalData] = await Promise.all([
                FileService.getFilesByEvaluation(evalId),
                EvaluationService.getEvaluationById(evalId),
            ]);
            setFiles(fileList);
            setEvaluation(evalData);

            const hasDueScheduled = fileList.some(
                (f) =>
                    f.estado_visibilidad === 'PROGRAMADO' &&
                    f.fecha_disponibilidad &&
                    Date.now() >= new Date(f.fecha_disponibilidad).getTime()
            );
            if (hasDueScheduled) {
                NotificationService.triggerScheduledCheck();
            }
        } catch (error) {
            console.error('Error cargando archivos:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();

        const handleRefresh = () => {
            loadData();
        };
        window.addEventListener('smarteval:refresh-files', handleRefresh);

        if (!evalId) {
            return () => {
                window.removeEventListener('smarteval:refresh-files', handleRefresh);
            };
        }

        // Suscripción reactiva en tiempo real a cambios en tabla_archivo y tabla_evaluacion
        const channel = supabase
            .channel(`realtime_archivos_${evalId}`)
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'tabla_archivo',
                    filter: `ref_evaluacion=eq.${evalId}`,
                },
                (payload) => {
                    const updated = payload.new as Archivo;
                    setFiles((prev) =>
                        prev.map((f) => (f.id === updated.id ? { ...f, ...updated } : f))
                    );
                }
            )
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'tabla_evaluacion',
                    filter: `id=eq.${evalId}`,
                },
                (payload) => {
                    const updatedEval = payload.new as Evaluacion;
                    setEvaluation((prev) => (prev ? { ...prev, ...updatedEval } : updatedEval));
                }
            )
            .subscribe();

        return () => {
            window.removeEventListener('smarteval:refresh-files', handleRefresh);
            supabase.removeChannel(channel);
        };
    }, [evalId]);

    // Función para formatear fechas de disponibilidad según estado_visibilidad
    const formatDisponibilidad = (file: Archivo): string => {
        const estadoVisibilidad =
            file.estado_visibilidad || (file.fecha_disponibilidad ? 'PROGRAMADO' : 'VISIBLE');

        if (estadoVisibilidad === 'OCULTO') return 'Privado (Oculto)';
        if (estadoVisibilidad === 'VISIBLE') return 'Inmediata';

        if (estadoVisibilidad === 'PROGRAMADO' && file.fecha_disponibilidad) {
            const d = new Date(file.fecha_disponibilidad);
            if (isNaN(d.getTime())) return '-';

            const day = String(d.getDate()).padStart(2, '0');
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const year = String(d.getFullYear()).slice(2);
            const hours = String(d.getHours()).padStart(2, '0');
            const minutes = String(d.getMinutes()).padStart(2, '0');

            return `${day}/${month}/${year} ${hours}:${minutes}`;
        }

        return '-';
    };

    // Calcular estado efectivo: Visible, Oculto o Programado
    const getFileEstado = (file: Archivo): 'Visible' | 'Oculto' | 'Programado' => {
        const estadoVisibilidad =
            file.estado_visibilidad || (file.fecha_disponibilidad ? 'PROGRAMADO' : 'VISIBLE');

        if (estadoVisibilidad === 'OCULTO') return 'Oculto';
        if (estadoVisibilidad === 'PROGRAMADO') {
            if (file.fecha_disponibilidad && Date.now() < new Date(file.fecha_disponibilidad).getTime()) {
                return 'Programado';
            }
            return 'Visible';
        }
        return 'Visible';
    };

    // Alternar rápidamente la visibilidad de la evaluación completa desde el badge superior
    const handleToggleEvaluationVisibility = async () => {
        if (!evaluation) return;
        const nextEvalEstado: EstadoEvaluacion = evaluation.estado === 'VISIBLE' ? 'OCULTO' : 'VISIBLE';
        try {
            setTogglingEvalVisibility(true);
            const updatedEval = await EvaluationService.setEvaluationVisibility(
                evalId,
                nextEvalEstado,
                'DOCENTE_MANUAL'
            );
            setEvaluation(updatedEval);
            if (nextEvalEstado === 'VISIBLE') {
                feedback.success('Evaluación publicada', `"${updatedEval.titulo}" ahora es visible para los estudiantes.`);
            } else {
                feedback.success('Evaluación ocultada', `"${updatedEval.titulo}" ahora está oculta para los estudiantes.`);
            }
        } catch (err: any) {
            feedback.error('Error al cambiar estado de evaluación', err.message || 'No se pudo actualizar la evaluación.');
        } finally {
            setTogglingEvalVisibility(false);
        }
    };

    // Alternar rápidamente entre OCULTO y VISIBLE desde la tabla
    const handleToggleVisibility = async (file: Archivo, e: React.MouseEvent) => {
        e.stopPropagation();
        const currentEstado = getFileEstado(file);
        const nextEstado: EstadoVisibilidadArchivo = currentEstado === 'Visible' ? 'OCULTO' : 'VISIBLE';

        if (nextEstado === 'VISIBLE' && evaluation?.estado === 'OCULTO') {
            setPendingPublishFile(file);
            return;
        }

        try {
            setTogglingId(file.id);
            const updated = await FileService.updateFile(file.id, {
                estado_visibilidad: nextEstado,
                fecha_disponibilidad: null,
            });
            setFiles((prev) => prev.map((f) => (f.id === updated.id ? { ...f, ...updated } : f)));
            if (nextEstado === 'VISIBLE') {
                feedback.success('Archivo publicado', `"${file.nombre}" ahora es visible para los estudiantes.`);
            } else {
                feedback.success('Archivo ocultado', `"${file.nombre}" ahora está oculto para los estudiantes.`);
            }
        } catch (err: any) {
            feedback.error('Error al cambiar visibilidad', err.message || 'No se pudo actualizar la visibilidad.');
        } finally {
            setTogglingId(null);
        }
    };

    // Confirmar publicación conjunta de evaluación + archivo
    const handleConfirmPublishBoth = async () => {
        if (!pendingPublishFile) return;
        try {
            setPublishingBoth(true);
            const { evaluacion: updatedEval, archivo: updatedFile } =
                await EvaluationService.publishEvaluationWithFile(evalId, pendingPublishFile.id, {
                    fecha_disponibilidad: null,
                });
            setEvaluation(updatedEval);
            setFiles((prev) =>
                prev.map((f) => (f.id === updatedFile.id ? { ...f, ...updatedFile } : f))
            );
            feedback.success(
                'Evaluación y archivo publicados',
                'La evaluación y el archivo ahora son visibles para los estudiantes.'
            );
            setPendingPublishFile(null);
        } catch (err: any) {
            feedback.error(
                'Error al publicar',
                err.message || 'No se pudo publicar la evaluación y el archivo.'
            );
        } finally {
            setPublishingBoth(false);
        }
    };

    // Mapeo amigable de Tipo de Documento
    const formatTipoDoc = (tipo: TipoDocumentoAcademico) => {
        const map: Record<string, string> = {
            DOCUMENTO: 'Documento',
            INSTRUMENTO: 'Instrumento',
            APOYO: 'Apoyo',
        };
        return map[tipo] || tipo;
    };

    // Mapeo amigable de Origen
    const formatOrigen = (origen: string) => {
        const map: Record<string, string> = {
            SUBIDO: 'Subido',
            MANUAL: 'Subido',
            PLANTILLA: 'Plantilla',
            IA: 'IA',
        };
        return map[origen] || origen;
    };

    // Icono correspondiente según formato/MIME (usando React.createElement para validez en .ts)
    const renderFileIcon = (mime: string): React.ReactNode => {
        if (mime.includes('pdf')) {
            return React.createElement(
                'div',
                { className: 'p-2 bg-secondary/50 text-primary rounded-xl shrink-0' },
                React.createElement(PDFIcon, { size: 18 })
            );
        }
        if (mime.includes('video') || mime.includes('youtube') || mime.includes('vimeo')) {
            return React.createElement(
                'div',
                { className: 'p-2 bg-secondary/50 text-primary rounded-xl shrink-0' },
                React.createElement(VideoIcon, { size: 18 })
            );
        }
        return React.createElement(
            'div',
            { className: 'p-2 bg-secondary/50 text-primary rounded-xl shrink-0' },
            React.createElement(FileTextIcon, { size: 18 })
        );
    };

    // Apertura segura para previsualización en nueva pestaña mediante el API proxy exclusivo de gestores
    const handleOpenFile = async (file: Archivo) => {
        try {
            const url = await FileService.getDocentePreviewUrl(file.id);
            window.open(url, '_blank');
        } catch (err: any) {
            feedback.error('Error al abrir archivo', err.message || 'No se pudo generar el enlace de visualización.');
        }
    };

    // Descarga directa del archivo al disco mediante Blob desde el API proxy
    const handleDownload = async (file: Archivo, e: React.MouseEvent) => {
        e.stopPropagation();
        try {
            setDownloadingId(file.id);
            feedback.info('Iniciando descarga...', `Preparando "${file.nombre}" para descarga.`);
            const blob = await FileService.downloadBlob(file.id);
            FileService.triggerBrowserDownload(blob, file.nombre);
            feedback.success('Descarga iniciada', `"${file.nombre}" se descargó exitosamente.`);
        } catch (error: any) {
            feedback.error('Error al descargar', error.message || 'No se pudo descargar el archivo o aún no está disponible.');
        } finally {
            setDownloadingId(null);
        }
    };

    // Borrado de archivo
    const handleDelete = async () => {
        if (!deletingFile) return;
        setDeleteLoading(true);
        try {
            await FileService.deleteFile(deletingFile.id, deletingFile.storage_path);
            feedback.success('Archivo eliminado', `"${deletingFile.nombre}" ha sido eliminado.`);
            setFiles((prev) => prev.filter((f) => f.id !== deletingFile.id));
            setDeletingFile(null);
        } catch (error: any) {
            feedback.error('Error al eliminar archivo', error.message || 'Error al eliminar el archivo.');
        } finally {
            setDeleteLoading(false);
        }
    };

    // Filtrar archivos
    const filteredFiles = files.filter((f) => {
        const matchesSearch = f.nombre.toLowerCase().includes(search.toLowerCase());
        const matchesTipo = tipoFilter === 'ALL' || f.tipo_documento === tipoFilter;
        const estado = getFileEstado(f);
        const matchesEstado = estadoFilter === 'ALL' || estado === estadoFilter;
        return matchesSearch && matchesTipo && matchesEstado;
    });

    const handleUploaded = (newFile: Archivo) => {
        setFiles((prev) => [newFile, ...prev]);
    };

    const handleUpdated = (updated: Archivo) => {
        setFiles((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
    };

    return {
        files,
        setFiles,
        evaluation,
        setEvaluation,
        loading,
        search,
        setSearch,
        tipoFilter,
        setTipoFilter,
        estadoFilter,
        setEstadoFilter,
        showFilterMenu,
        setShowFilterMenu,
        filteredFiles,
        // Modales y estados de operación
        isUploadOpen,
        setIsUploadOpen,
        settingsFile,
        setSettingsFile,
        deletingFile,
        setDeletingFile,
        deleteLoading,
        downloadingId,
        togglingId,
        pendingPublishFile,
        setPendingPublishFile,
        publishingBoth,
        togglingEvalVisibility,
        // Handlers de acción
        loadData,
        handleToggleEvaluationVisibility,
        handleToggleVisibility,
        handleConfirmPublishBoth,
        handleOpenFile,
        handleDownload,
        handleDelete,
        handleUploaded,
        handleUpdated,
        // Funciones auxiliares de formato
        formatDisponibilidad,
        getFileEstado,
        formatTipoDoc,
        formatOrigen,
        renderFileIcon,
    };
};
