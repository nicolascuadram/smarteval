import React, { useState, useEffect } from 'react';
import { FileService } from '../../../services/FileService';
import { useAuth } from '../../../hooks/useAuth';
import { feedback } from '../../../utils/feedback';
import type { Archivo, TipoDocumentoAcademico } from '../../../types/database.types';
import { UploadFileModal } from './UploadFileModal';
import { FileSettingsModal } from './FileSettingsModal';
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
    RotateCwIcon,
    SparklesIcon,
} from '../../icons/react/Icons';
import { supabase } from '../../../utils/supabase';
import { ContextService } from '../../../services/ContextService';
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

    const loadData = async () => {
        try {
            setLoading(true);
            const fileList = await FileService.getFilesByEvaluation(evalId);
            setFiles(fileList);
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

        // Suscripción reactiva en tiempo real a cambios en tabla_archivo para esta evaluación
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
            .subscribe();

        return () => {
            window.removeEventListener('smarteval:refresh-files', handleRefresh);
            supabase.removeChannel(channel);
        };
    }, [evalId]);

    // Función para formatear fechas de disponibilidad
    const formatDisponibilidad = (fechaIso: string | null) => {
        if (!fechaIso) return 'Inmediata';
        const d = new Date(fechaIso);
        if (isNaN(d.getTime())) return '-';

        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = String(d.getFullYear()).slice(2);
        const hours = String(d.getHours()).padStart(2, '0');
        const minutes = String(d.getMinutes()).padStart(2, '0');

        return `${day}/${month}/${year} ${hours}:${minutes}`;
    };

    // Calcular estado: Visible u Oculto
    const getFileEstado = (fechaIso: string | null): 'Visible' | 'Oculto' => {
        if (!fechaIso) return 'Visible';
        const target = new Date(fechaIso).getTime();
        const now = Date.now();
        return now >= target ? 'Visible' : 'Oculto';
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

    // Alternar activación de Contexto IA
    const handleToggleContexto = async (file: Archivo, e: React.MouseEvent) => {
        e.stopPropagation();
        const newContextoState = !file.es_contexto_ia;
        setTogglingId(file.id);

        // Actualización optimista inmediata
        setFiles((prev) =>
            prev.map((f) =>
                f.id === file.id
                    ? {
                          ...f,
                          es_contexto_ia: newContextoState,
                          estado_indexacion: newContextoState ? 'PROCESSING' : 'NOT_INDEXED',
                      }
                    : f
            )
        );

        try {
            if (newContextoState) {
                await ContextService.indexFile(file.id, evalId);
                feedback.info('Indexación solicitada', `"${file.nombre}" se procesará como contexto para la IA.`);
            } else {
                await ContextService.unindexFile(file.id);
                feedback.info('Archivo desindexado', `"${file.nombre}" ya no forma parte del contexto de IA.`);
            }
        } catch (err: any) {
            feedback.error('Error al actualizar contexto', err.message || 'No se pudo cambiar el estado de contexto.');
            loadData();
        } finally {
            setTogglingId(null);
        }
    };

    // Reintentar indexación de un archivo fallido
    const handleRetryIndex = async (file: Archivo, e: React.MouseEvent) => {
        e.stopPropagation();
        setTogglingId(file.id);
        setFiles((prev) =>
            prev.map((f) =>
                f.id === file.id
                    ? { ...f, estado_indexacion: 'PROCESSING' }
                    : f
            )
        );
        try {
            await ContextService.indexFile(file.id, evalId);
            feedback.info('Reintentando indexación', `Reintentando el procesamiento de "${file.nombre}".`);
        } catch (err: any) {
            feedback.error('Error al reintentar indexación', err.message || 'Fallo al reintentar.');
            loadData();
        } finally {
            setTogglingId(null);
        }
    };

    // Renderizado del badge visual de estado de indexación
    const renderIndexBadge = (file: Archivo) => {
        if (!file.es_contexto_ia || file.estado_indexacion === 'NOT_INDEXED') {
            return (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-neutral/10 text-placeholder border border-border/50">
                    <span className="w-1.5 h-1.5 rounded-full bg-placeholder/60" />
                    No indexado
                </span>
            );
        }

        if (file.estado_indexacion === 'PROCESSING') {
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 animate-pulse">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />
                    Indexando...
                </span>
            );
        }

        if (file.estado_indexacion === 'SUCCESS') {
            const hasZeroChunks = typeof file.chunks_count === 'number' && file.chunks_count === 0;
            if (hasZeroChunks) {
                return (
                    <span
                        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20"
                        title="El documento fue procesado pero no se detectó texto indexable (posible PDF escaneado o vacío)."
                    >
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                        Sin texto (0)
                    </span>
                );
            }
            return (
                <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20"
                    title={typeof file.chunks_count === 'number' ? `${file.chunks_count} fragmentos vectorizados disponibles para IA` : 'Indexado para IA'}
                >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Indexado{typeof file.chunks_count === 'number' && file.chunks_count > 0 ? ` (${file.chunks_count})` : ''}
                </span>
            );
        }

        if (file.estado_indexacion === 'FAILED') {
            return (
                <div className="inline-flex items-center gap-1.5">
                    <span
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-error/10 text-error border border-error/20"
                        title="Error en extracción o vectorización (posible PDF escaneado sin texto o conexión interrumpida). Pulsa el botón para reintentar."
                    >
                        <span className="w-1.5 h-1.5 rounded-full bg-error" />
                        Fallido
                    </span>
                    <button
                        onClick={(e) => handleRetryIndex(file, e)}
                        className="p-1 rounded-md text-error hover:bg-error/10 transition-colors cursor-pointer"
                        title="Reintentar indexación"
                        disabled={togglingId === file.id}
                    >
                        <RotateCwIcon size={12} className={togglingId === file.id ? 'animate-spin' : ''} />
                    </button>
                </div>
            );
        }

        return null;
    };

    // Renderizado del switch tipo toggle interactivo
    const renderContextToggle = (file: Archivo) => {
        const isBusy = togglingId === file.id;
        return (
            <label
                className="relative inline-flex items-center cursor-pointer select-none"
                onClick={(e) => e.stopPropagation()}
                title={file.es_contexto_ia ? 'Desactivar como contexto IA' : 'Activar como contexto IA'}
            >
                <input
                    type="checkbox"
                    checked={file.es_contexto_ia}
                    onChange={(e) => handleToggleContexto(file, e as any)}
                    disabled={isBusy}
                    className="sr-only peer"
                />
                <div className="w-8 h-4.5 bg-neutral/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-border/60 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-primary disabled:opacity-50"></div>
            </label>
        );
    };

    // Apertura segura para previsualización en nueva pestaña mediante el API proxy
    const handleOpenFile = (file: Archivo) => {
        const url = FileService.getPreviewUrl(file.id);
        window.open(url, '_blank');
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
        const estado = getFileEstado(f.fecha_disponibilidad);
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
                    <h1 className="text-2xl sm:text-3xl font-bold text-heading tracking-tight">Archivos</h1>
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
                                    {['ALL', 'Visible', 'Oculto'].map((st) => (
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
                    <TableHead>Nombre</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Creador</TableHead>
                    <TableHead>Origen</TableHead>
                    <TableHead>Disponibilidad</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Contexto IA</TableHead>
                    <TableHead>Indexación</TableHead>
                    <TableHead align="right">Acciones</TableHead>
                </TableHeader>
                <TableBody>
                    {loading ? (
                        <TableLoadingRow colSpan={9} text="Cargando material académico..." />
                    ) : filteredFiles.length > 0 ? (
                        filteredFiles.map((file) => {
                            const creatorName = file.gestor?.nombre_completo || 'Jhon Doe';
                            const estado = getFileEstado(file.fecha_disponibilidad);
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
                                                {file.es_contexto_ia && (
                                                    <span
                                                        className="px-1.5 py-0.5 text-[10px] font-extrabold uppercase bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 rounded-md shrink-0 flex items-center gap-1"
                                                        title="Documento marcado como contexto para IA"
                                                    >
                                                        <SparklesIcon size={10} />
                                                        IA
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
                                        {formatDisponibilidad(file.fecha_disponibilidad)}
                                    </TableCell>

                                    {/* Estado */}
                                    <TableCell>
                                        <span
                                            className={`font-semibold text-xs ${estado === 'Visible' ? 'text-neutral' : 'text-placeholder'
                                                }`}
                                        >
                                            {estado}
                                        </span>
                                    </TableCell>

                                    {/* Contexto IA Switch */}
                                    <TableCell onClick={(e) => e.stopPropagation()}>
                                        <div className="flex items-center">
                                            {renderContextToggle(file)}
                                        </div>
                                    </TableCell>

                                    {/* Estado Indexación Badge */}
                                    <TableCell onClick={(e) => e.stopPropagation()}>
                                        <div className="flex items-center">
                                            {renderIndexBadge(file)}
                                        </div>
                                    </TableCell>

                                    {/* Acciones */}
                                    <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                                        <div className="flex items-center justify-end gap-2">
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
            />

            <FileSettingsModal
                file={settingsFile}
                isOpen={!!settingsFile}
                onClose={() => setSettingsFile(null)}
                onUpdated={handleUpdated}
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
