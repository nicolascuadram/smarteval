import React, { useState, useEffect } from 'react';
import { FileService } from '../../../services/FileService';
import { AuthService } from '../../../services/AuthService';
import { feedback } from '../../../utils/feedback';
import type { Archivo, Usuario, TipoDocumentoAcademico } from '../../../types/database.types';
import { UploadFileModal } from './UploadFileModal';
import { FileSettingsModal } from './FileSettingsModal';
import { NewFileChoiceModal } from './NewFileChoiceModal';
import {
    SearchIcon,
    ListFilterIcon,
    PlusIcon,
    DownloadIcon,
    Trash2Icon,
    SettingsIcon,
    PDFIcon,
    VideoIcon,
    FileTextIcon,
    FileSlidersIcon,
} from '../../icons/react/Icons';

interface FilesTableProps {
    evalId: string;
    courseId: string;
}

export const FilesTable: React.FC<FilesTableProps> = ({ evalId, courseId }) => {
    const [files, setFiles] = useState<Archivo[]>([]);
    const [user, setUser] = useState<Usuario | null>(null);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [tipoFilter, setTipoFilter] = useState<string>('ALL');
    const [estadoFilter, setEstadoFilter] = useState<string>('ALL');
    const [showFilterMenu, setShowFilterMenu] = useState(false);

    // Modales y acciones
    const [isUploadOpen, setIsUploadOpen] = useState(false);
    const [isChoiceOpen, setIsChoiceOpen] = useState(false);
    const [settingsFile, setSettingsFile] = useState<Archivo | null>(null);
    const [deletingFile, setDeletingFile] = useState<Archivo | null>(null);
    const [deleteLoading, setDeleteLoading] = useState(false);
    const [downloadingId, setDownloadingId] = useState<string | null>(null);

    const loadData = async () => {
        try {
            setLoading(true);
            const [profile, fileList] = await Promise.all([
                AuthService.getUserProfile(),
                FileService.getFilesByEvaluation(evalId),
            ]);
            setUser(profile);
            setFiles(fileList);
        } catch (error) {
            console.error('Error cargando archivos:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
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
                    onClick={() => setIsChoiceOpen(true)}
                    className="btn btn-primary flex items-center justify-center gap-2 self-start sm:self-auto px-5 py-2.5 rounded-xl shadow-xs cursor-pointer"
                >
                    <PlusIcon size={18} />
                    <span>Nuevo Archivo</span>
                </button>
            </div>

            {/* Barra de Búsqueda y Filtro */}
            <div className="flex justify-between items-center gap-3">
                <div className="relative flex-1 max-w-md">
                    <SearchIcon size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-placeholder pointer-events-none" />
                    <input
                        type="text"
                        placeholder="Buscar archivos..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full bg-white border border-border rounded-xl pl-10 pr-4 py-2 text-sm text-heading placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-primary shadow-xs"
                    />
                </div>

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
            <div className="bg-white rounded-2xl border border-border overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-[#F8FAFC] border-b border-border text-[11px] font-bold text-neutral uppercase tracking-wider">
                                <th className="px-6 py-3.5">Nombre</th>
                                <th className="px-6 py-3.5">Tipo</th>
                                <th className="px-6 py-3.5">Creador</th>
                                <th className="px-6 py-3.5">Origen</th>
                                <th className="px-6 py-3.5">Disponibilidad</th>
                                <th className="px-6 py-3.5">Estado</th>
                                <th className="px-6 py-3.5 text-right">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60 text-sm">
                            {loading ? (
                                <tr>
                                    <td colSpan={7} className="px-6 py-12 text-center text-neutral animate-pulse">
                                        Cargando material académico...
                                    </td>
                                </tr>
                            ) : filteredFiles.length > 0 ? (
                                filteredFiles.map((file) => {
                                    const creatorName = file.gestor?.nombre_completo || 'Jhon Doe';
                                    const estado = getFileEstado(file.fecha_disponibilidad);
                                    const isExternalVideo = file.tipo_mime.includes('youtube') || file.tipo_mime.includes('vimeo');

                                    return (
                                        <tr
                                            key={file.id}
                                            onClick={() => handleOpenFile(file)}
                                            className="hover:bg-tertiary/40 cursor-pointer transition-colors group"
                                        >
                                            {/* Nombre con icono y badge QR */}
                                            <td className="px-6 py-4">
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
                                            </td>

                                            {/* Tipo */}
                                            <td className="px-6 py-4 text-neutral font-medium">
                                                {formatTipoDoc(file.tipo_documento)}
                                            </td>

                                            {/* Creador */}
                                            <td className="px-6 py-4 text-neutral font-medium">
                                                {creatorName}
                                            </td>

                                            {/* Origen */}
                                            <td className="px-6 py-4 text-neutral font-medium">
                                                {formatOrigen(file.origen)}
                                            </td>

                                            {/* Disponibilidad */}
                                            <td className="px-6 py-4 text-neutral font-medium text-xs">
                                                {formatDisponibilidad(file.fecha_disponibilidad)}
                                            </td>

                                            {/* Estado */}
                                            <td className="px-6 py-4">
                                                <span
                                                    className={`font-semibold text-xs ${estado === 'Visible' ? 'text-neutral' : 'text-placeholder'
                                                        }`}
                                                >
                                                    {estado}
                                                </span>
                                            </td>

                                             {/* Acciones */}
                                            <td className="px-6 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                                                <div className="flex items-center justify-end gap-2">
                                                    {/* Botón Editar Plantilla (si origen === 'PLANTILLA') */}
                                                    {file.origen === 'PLANTILLA' && (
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
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan={7} className="px-6 py-12 text-center">
                                        <div className="flex flex-col items-center justify-center text-neutral">
                                            <FileTextIcon size={32} className="text-placeholder mb-2" />
                                            <p className="font-semibold text-heading text-sm">No hay archivos en esta evaluación</p>
                                            <p className="text-xs text-placeholder mt-0.5">
                                                {search || tipoFilter !== 'ALL' || estadoFilter !== 'ALL'
                                                    ? 'No coinciden archivos con los filtros actuales.'
                                                    : 'Sube tu primer archivo o enlace multimedia haciendo clic en "+ Nuevo Archivo".'}
                                            </p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Footer de la Tabla */}
                <div className="px-6 py-3.5 bg-white border-t border-border flex items-center justify-between text-xs text-neutral">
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
                </div>
            </div>

            {/* Modales */}
            <NewFileChoiceModal
                isOpen={isChoiceOpen}
                courseId={courseId}
                evalId={evalId}
                onClose={() => setIsChoiceOpen(false)}
                onOpenUpload={() => setIsUploadOpen(true)}
            />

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
            {deletingFile && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
                    <div className="bg-background rounded-2xl border border-border shadow-xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-150">
                        <div className="bg-white flex items-center justify-between px-6 py-4 border-b border-border">
                            <h3 className="text-lg font-bold text-heading">¿Eliminar archivo?</h3>
                        </div>
                        <div className="p-6 flex flex-col gap-4">
                            <p className="text-sm text-neutral">
                                ¿Estás seguro de que deseas eliminar <strong>"{deletingFile.nombre}"</strong>? Esta acción no se puede deshacer y se borrará del almacenamiento.
                            </p>
                            <div className="flex justify-end gap-2">
                                <button
                                    onClick={() => setDeletingFile(null)}
                                    className="btn btn-secondary btn-sm"
                                    disabled={deleteLoading}
                                >
                                    Cancelar
                                </button>
                                <button
                                    onClick={handleDelete}
                                    className="btn btn-sm text-white bg-red-600 hover:bg-error"
                                    disabled={deleteLoading}
                                >
                                    {deleteLoading ? 'Eliminando...' : 'Sí, eliminar'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
