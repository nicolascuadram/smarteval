import React, { useState, useEffect } from 'react';
import { FileService } from '../../../services/FileService';
import { EvaluationService } from '../../../services/EvaluationService';
import { NotificationService } from '../../../services/NotificationService';
import { useAuth } from '../../../hooks/useAuth';
import { feedback } from '../../../utils/feedback';
import type {
    Archivo,
    Evaluacion,
    EstadoEvaluacion,
    TipoDocumentoAcademico,
    EstadoVisibilidadArchivo,
} from '../../../types/database.types';
import { UploadFileModal } from './UploadFileModal';
import { FileSettingsModal } from './FileSettingsModal';
import { EvaluationVisibilityPromptModal } from './EvaluationVisibilityPromptModal';
import {
    ListFilterIcon,
    PlusIcon,
    DownloadIcon,
    Trash2Icon,
    SettingsIcon,
    PDFIcon,
    VideoIcon,
    FileTextIcon,
    FileSlidersIcon,
    EyeIcon,
    EyeOffIcon,
} from '../../icons/react/Icons';
import { supabase } from '../../../utils/supabase';
import {
    Table,
    TableHeader,
    TableHead,
    TableBody,
    TableRow,
    TableCell,
    TableLoadingRow,
    TableEmptyState,
    TableFooter,
    SearchInput,
    ConfirmDialog,
} from '../../ui';

interface FilesTableProps {
    evalId: string;
    courseId: string;
}

export const FilesTable: React.FC<FilesTableProps> = ({ evalId, courseId }) => {
    const { user } = useAuth();
    const [files, setFiles] = useState<Archivo[]>([]);
    const [evaluation, setEvaluation] = useState<Evaluacion | null>(null);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [tipoFilter, setTipoFilter] = useState<string>('ALL');
    const [estadoFilter, setEstadoFilter] = useState<string>('ALL');
    const [showFilterMenu, setShowFilterMenu] = useState(false);

    // Modales y acciones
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
    const formatDisponibilidad = (file: Archivo) => {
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

    // Icono correspondiente según formato/MIME
    const renderFileIcon = (mime: string) => {
        if (mime.includes('pdf')) {
            return (
                <div className="p-2 bg-secondary/50 text-primary rounded-xl shrink-0">
                    <PDFIcon size={18} />
                </div>
            );
        }
        if (mime.includes('video') || mime.includes('youtube') || mime.includes('vimeo')) {
            return (
                <div className="p-2 bg-secondary/50 text-primary rounded-xl shrink-0">
                    <VideoIcon size={18} />
                </div>
            );
        }
        return (
            <div className="p-2 bg-secondary/50 text-primary rounded-xl shrink-0">
                <FileTextIcon size={18} />
            </div>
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

    return (
        <div className="flex flex-col gap-6">
            {/* Header de la sección */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <div className="flex flex-wrap items-center gap-3">
                        <h1 className="text-2xl sm:text-3xl font-bold text-heading tracking-tight">Archivos</h1>
                        {evaluation && (
                            <button
                                type="button"
                                onClick={handleToggleEvaluationVisibility}
                                disabled={togglingEvalVisibility}
                                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-colors shadow-2xs cursor-pointer disabled:opacity-50 ${
                                    evaluation.estado === 'VISIBLE'
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                        : 'bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200'
                                }`}
                                title={
                                    evaluation.estado === 'VISIBLE'
                                        ? 'La evaluación es visible para estudiantes. Haz clic para ocultarla.'
                                        : 'La evaluación está oculta para estudiantes. Haz clic para hacerla visible.'
                                }
                            >
                                {evaluation.estado === 'VISIBLE' ? (
                                    <>
                                        <EyeIcon size={13} />
                                        <span>Evaluación: Visible</span>
                                    </>
                                ) : (
                                    <>
                                        <EyeOffIcon size={13} />
                                        <span>Evaluación: Oculta</span>
                                    </>
                                )}
                            </button>
                        )}
                    </div>
                    <p className="text-sm text-neutral mt-1">Gestiona el material académico de tu evaluación.</p>
                </div>

                <button
                    onClick={() => setIsUploadOpen(true)}
                    className="btn btn-primary flex items-center justify-center gap-2 self-start sm:self-auto px-5 py-2.5 rounded-xl shadow-xs cursor-pointer"
                >
                    <PlusIcon size={18} />
                    <span>Nuevo Archivo</span>
                </button>
            </div>

            {/* Barra de Búsqueda y Filtro */}
            <div className="flex justify-between items-center gap-3">
                <SearchInput
                    value={search}
                    onChange={setSearch}
                    placeholder="Buscar archivos..."
                    className="flex-1 max-w-md"
                />

                <div className="relative">
                    <button
                        onClick={() => setShowFilterMenu(!showFilterMenu)}
                        className={`btn-filter ${tipoFilter !== 'ALL' || estadoFilter !== 'ALL' ? 'text-primary' : 'text-heading'
                            }`}
                    >
                        <ListFilterIcon size={16} />
                        <span className='text-sm'>Filtrar</span>
                    </button>

                    {showFilterMenu && (
                        <div className="absolute right-0 mt-2 w-56 bg-white border border-border rounded-xl shadow-lg p-3 z-30 animate-in fade-in duration-100 flex flex-col gap-2">
                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-wider text-placeholder px-2 mb-1">
                                    Tipo de Documento
                                </p>
                                <div className="flex flex-col gap-0.5">
                                    {['ALL', 'DOCUMENTO', 'INSTRUMENTO', 'APOYO'].map((t) => (
                                        <button
                                            key={t}
                                            onClick={() => {
                                                setTipoFilter(t);
                                                setShowFilterMenu(false);
                                            }}
                                            className={`w-full text-left px-2 py-1 text-xs rounded-lg font-medium cursor-pointer ${tipoFilter === t ? 'bg-primary/10 text-primary font-bold' : 'text-neutral hover:bg-tertiary'
                                                }`}
                                        >
                                            {t === 'ALL' ? 'Todos los tipos' : formatTipoDoc(t as any)}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <hr className="border-border/60" />
                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-wider text-placeholder px-2 mb-1">
                                    Estado
                                </p>
                                <div className="flex flex-col gap-0.5">
                                    {['ALL', 'Visible', 'Oculto', 'Programado'].map((st) => (
                                        <button
                                            key={st}
                                            onClick={() => {
                                                setEstadoFilter(st);
                                                setShowFilterMenu(false);
                                            }}
                                            className={`w-full text-left px-2 py-1 text-xs rounded-lg font-medium cursor-pointer ${estadoFilter === st ? 'bg-primary/10 text-primary font-bold' : 'text-neutral hover:bg-tertiary'
                                                }`}
                                        >
                                            {st === 'ALL' ? 'Todos los estados' : st}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Tabla de Archivos */}
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Nombre</TableHead>
                        <TableHead>Tipo</TableHead>
                        <TableHead>Creador</TableHead>
                        <TableHead>Origen</TableHead>
                        <TableHead>Disponibilidad</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead align="right">Acciones</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {loading ? (
                        <TableLoadingRow colSpan={7} text="Cargando material académico..." />
                    ) : filteredFiles.length > 0 ? (
                        filteredFiles.map((file) => {
                            const creatorName = file.gestor?.nombre_completo || 'Jhon Doe';
                            const estado = getFileEstado(file);
                            const isExternalVideo = file.tipo_mime.includes('youtube') || file.tipo_mime.includes('vimeo');

                            return (
                                <TableRow
                                    key={file.id}
                                    onClick={() => handleOpenFile(file)}
                                    className="cursor-pointer"
                                >
                                    {/* Nombre con icono y badge QR */}
                                    <TableCell>
                                        <div className="flex items-center gap-3">
                                            {renderFileIcon(file.tipo_mime)}
                                            <div className="flex items-center gap-2">
                                                <span className="font-bold text-heading group-hover:text-primary transition-colors truncate max-w-xs sm:max-w-sm">
                                                    {file.nombre}
                                                </span>
                                                {file.qr_inyectado && (
                                                    <span
                                                        className="px-1.5 py-0.5 text-[10px] font-extrabold uppercase bg-primary/10 text-primary border border-primary/20 rounded-md shrink-0"
                                                        title="Este documento contiene un código QR inyectado"
                                                    >
                                                        QR
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </TableCell>

                                    {/* Tipo */}
                                    <TableCell className="text-neutral font-medium">
                                        {formatTipoDoc(file.tipo_documento)}
                                    </TableCell>

                                    {/* Creador */}
                                    <TableCell className="text-neutral font-medium">
                                        {creatorName}
                                    </TableCell>

                                    {/* Origen */}
                                    <TableCell className="text-neutral font-medium">
                                        {formatOrigen(file.origen)}
                                    </TableCell>

                                    {/* Disponibilidad */}
                                    <TableCell className="text-neutral font-medium text-xs">
                                        {formatDisponibilidad(file)}
                                    </TableCell>

                                    {/* Estado */}
                                    <TableCell onClick={(e) => e.stopPropagation()}>
                                        {estado === 'Visible' && (
                                            <button
                                                type="button"
                                                disabled={togglingId === file.id}
                                                onClick={(e) => handleToggleVisibility(file, e)}
                                                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-2xs hover:bg-emerald-100 transition-colors cursor-pointer disabled:opacity-50"
                                                title="Visible para estudiantes. Haz clic para ocultar."
                                            >
                                                Visible
                                            </button>
                                        )}
                                        {estado === 'Programado' && (
                                            <button
                                                type="button"
                                                disabled={togglingId === file.id}
                                                onClick={(e) => handleToggleVisibility(file, e)}
                                                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 shadow-2xs hover:bg-amber-100 transition-colors cursor-pointer disabled:opacity-50"
                                                title="Programado para liberarse automáticamente. Haz clic para publicar ahora."
                                            >
                                                Programado
                                            </button>
                                        )}
                                        {estado === 'Oculto' && (
                                            <button
                                                type="button"
                                                disabled={togglingId === file.id}
                                                onClick={(e) => handleToggleVisibility(file, e)}
                                                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200 shadow-2xs hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-50"
                                                title="Oculto para estudiantes. Haz clic para publicar."
                                            >
                                                Oculto
                                            </button>
                                        )}
                                    </TableCell>

                                    {/* Acciones */}
                                    <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                                        <div className="flex items-center justify-end gap-2">
                                            {/* Botón Rápido Alternar Visibilidad */}
                                            <button
                                                type="button"
                                                onClick={(e) => handleToggleVisibility(file, e)}
                                                disabled={togglingId === file.id}
                                                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors shadow-2xs cursor-pointer disabled:opacity-50 ${
                                                    estado === 'Visible'
                                                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                                        : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                                                }`}
                                                title={
                                                    estado === 'Visible'
                                                        ? 'Ocultar archivo a estudiantes'
                                                        : 'Hacer visible inmediatamente para estudiantes'
                                                }
                                            >
                                                {estado === 'Visible' ? <EyeIcon size={16} /> : <EyeOffIcon size={16} />}
                                            </button>

                                            {/* Botón Editar Plantilla (si origen === 'PLANTILLA' o 'IA' o tiene datos_plantilla) */}
                                            {(file.origen === 'PLANTILLA' || file.origen === 'IA' || !!file.datos_plantilla) && (
                                                <a
                                                    href={`/docente/curso/${courseId}/evaluacion/${evalId}/plantilla?archivoId=${file.id}`}
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="w-8 h-8 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
                                                    title="Editar plantilla y regenerar PDF"
                                                >
                                                    <FileSlidersIcon size={16} />
                                                </a>
                                            )}

                                            {/* Botón Descargar Directa (Azul) */}
                                            {!isExternalVideo && (
                                                <button
                                                    onClick={(e) => handleDownload(file, e)}
                                                    disabled={downloadingId === file.id}
                                                    className="w-8 h-8 rounded-lg bg-primary hover:bg-primary/80 text-white flex items-center justify-center transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
                                                    title="Descargar archivo directamente"
                                                >
                                                    <DownloadIcon size={16} />
                                                </button>
                                            )}

                                            {/* Botón Borrar (Rojo) */}
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setDeletingFile(file);
                                                }}
                                                className="w-8 h-8 rounded-lg bg-error hover:bg-error/80 text-white flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
                                                title="Eliminar archivo"
                                            >
                                                <Trash2Icon size={16} />
                                            </button>

                                            {/* Botón Configuración (Gris) */}
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setSettingsFile(file);
                                                }}
                                                className="w-8 h-8 rounded-lg bg-neutral hover:bg-neutral/80 text-white flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
                                                title="Configurar archivo"
                                            >
                                                <SettingsIcon size={16} />
                                            </button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            );
                        })
                    ) : (
                        <TableEmptyState
                            colSpan={9}
                            icon={<FileTextIcon size={32} className="text-placeholder mb-2" />}
                            title="No hay archivos en esta evaluación"
                            description={
                                search || tipoFilter !== 'ALL' || estadoFilter !== 'ALL'
                                    ? 'No coinciden archivos con los filtros actuales.'
                                    : 'Sube tu primer archivo o enlace multimedia haciendo clic en "+ Nuevo Archivo".'
                            }
                        />
                    )}
                </TableBody>
                <TableFooter>
                    <span>
                        Mostrando {filteredFiles.length} de {files.length} archivos
                    </span>
                    <div className="flex items-center gap-2">
                        <button className="p-1 rounded text-placeholder hover:text-heading disabled:opacity-40" disabled>
                            &lt;
                        </button>
                        <button className="p-1 rounded text-placeholder hover:text-heading disabled:opacity-40" disabled>
                            &gt;
                        </button>
                    </div>
                </TableFooter>
            </Table>

            {/* Modales */}
            <UploadFileModal
                evalId={evalId}
                userId={user?.id || ''}
                isOpen={isUploadOpen}
                onClose={() => setIsUploadOpen(false)}
                onUploaded={handleUploaded}
                evaluationEstado={evaluation?.estado || 'OCULTO'}
                onEvaluationPublished={(updatedEval) => setEvaluation(updatedEval)}
            />

            <FileSettingsModal
                file={settingsFile}
                isOpen={!!settingsFile}
                onClose={() => setSettingsFile(null)}
                onUpdated={handleUpdated}
                evaluationEstado={evaluation?.estado || 'OCULTO'}
                onEvaluationPublished={(updatedEval) => setEvaluation(updatedEval)}
            />

            <EvaluationVisibilityPromptModal
                isOpen={!!pendingPublishFile}
                evalTitle={evaluation?.titulo}
                fileName={pendingPublishFile?.nombre}
                isLoading={publishingBoth}
                onConfirmPublishBoth={handleConfirmPublishBoth}
                onCancel={() => setPendingPublishFile(null)}
            />

            {/* Modal de confirmación de borrado */}
            <ConfirmDialog
                isOpen={!!deletingFile}
                title="¿Eliminar archivo?"
                message={
                    deletingFile
                        ? `¿Estás seguro de que deseas eliminar "${deletingFile.nombre}"? Esta acción no se puede deshacer y se borrará del almacenamiento.`
                        : ''
                }
                confirmText="Sí, eliminar"
                cancelText="Cancelar"
                isDanger
                isLoading={deleteLoading}
                onConfirm={handleDelete}
                onCancel={() => setDeletingFile(null)}
            />
        </div>
    );
};
