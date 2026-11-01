import React from 'react';
import type { Archivo, TipoDocumentoAcademico } from '@core/types/database.types';
import { TableRow, TableCell } from '@components/ui';
import {
    EyeIcon,
    EyeOffIcon,
    FileSlidersIcon,
    DownloadIcon,
    Trash2Icon,
    SettingsIcon,
    SparklesIcon,
    CircleCheckIcon,
} from '@components/icons/react/Icons';

interface FileRowItemProps {
    file: Archivo;
    courseId: string;
    evalId: string;
    estado: 'Visible' | 'Oculto' | 'Programado';
    isToggling: boolean;
    isDownloading: boolean;
    isTogglingFeatured?: boolean;
    onOpenFile: (file: Archivo) => void;
    onToggleVisibility: (file: Archivo, e: React.MouseEvent) => void;
    onToggleFeatured?: (file: Archivo, e: React.MouseEvent) => void;
    onDownload: (file: Archivo, e: React.MouseEvent) => void;
    onDeleteClick: (file: Archivo) => void;
    onSettingsClick: (file: Archivo) => void;
    formatTipoDoc: (tipo: TipoDocumentoAcademico) => string;
    formatOrigen: (origen: string) => string;
    formatDisponibilidad: (file: Archivo) => string;
    renderFileIcon: (mime: string) => React.ReactNode;
}

export const FileRowItem: React.FC<FileRowItemProps> = ({
    file,
    courseId,
    evalId,
    estado,
    isToggling,
    isDownloading,
    isTogglingFeatured = false,
    onOpenFile,
    onToggleVisibility,
    onToggleFeatured,
    onDownload,
    onDeleteClick,
    onSettingsClick,
    formatTipoDoc,
    formatOrigen,
    formatDisponibilidad,
    renderFileIcon,
}) => {
    const creatorName = file.gestor?.nombre_completo || 'Jhon Doe';
    const isExternalVideo = file.tipo_mime.includes('youtube') || file.tipo_mime.includes('vimeo');
    const tipoLabel = file.tipo_documento ? formatTipoDoc(file.tipo_documento) : null;
    const origenLabel = file.origen ? formatOrigen(file.origen) : null;

    return (
        <TableRow
            key={file.id}
            onClick={() => onOpenFile(file)}
            className="cursor-pointer"
        >
            {/* Nombre con icono y badges (Tipo, Origen, QR) */}
            <TableCell className="w-[32%] max-w-[280px] px-4 py-3.5">
                <div className="flex items-center gap-2.5 min-w-0">
                    {renderFileIcon(file.tipo_mime)}
                    <div className="flex items-center gap-1.5 min-w-0 flex-wrap sm:flex-nowrap">
                        <span
                            className="font-bold text-heading group-hover:text-primary transition-colors truncate max-w-[120px] sm:max-w-[150px] md:max-w-[180px] lg:max-w-[210px]"
                            title={file.nombre}
                        >
                            {file.nombre}
                        </span>

                        <div className="flex items-center gap-1.5 shrink-0">
                            {/* Badge Tipo de Documento */}
                            {tipoLabel && (
                                <span
                                    className="px-1.5 py-0.5 text-badge font-bold uppercase tracking-wider bg-tertiary text-heading border border-border rounded-md shrink-0"
                                    title={`Tipo: ${tipoLabel}`}
                                >
                                    {tipoLabel}
                                </span>
                            )}

                            {/* Badge Origen */}
                            {origenLabel && (
                                <span
                                    className={`px-1.5 py-0.5 text-badge font-bold uppercase tracking-wider rounded-md shrink-0 border ${
                                        file.origen === 'IA'
                                            ? 'bg-primary/10 text-primary border-primary/20'
                                            : 'bg-surface text-neutral border-border'
                                    }`}
                                    title={`Origen: ${origenLabel}`}
                                >
                                    {origenLabel}
                                </span>
                            )}

                            {/* Badge QR */}
                            {file.qr_inyectado && (
                                <span
                                    className="px-1.5 py-0.5 text-badge font-extrabold uppercase bg-primary/10 text-primary border border-primary/20 rounded-md shrink-0"
                                    title="Este documento contiene un código QR inyectado"
                                >
                                    QR
                                </span>
                            )}

                            {/* Badge Destacado Oficial */}
                            {file.es_destacado && (
                                <span
                                    className="px-1.5 py-0.5 text-badge font-extrabold uppercase bg-success-bg text-success border border-success-border rounded-md shrink-0 flex items-center gap-1"
                                    title="Material oficial destacado de la evaluación"
                                >
                                    <CircleCheckIcon size={11} />
                                    Destacado
                                </span>
                            )}
                        </div>
                    </div>
                </div>
            </TableCell>

            {/* Creador */}
            <TableCell className="w-[18%] px-4 py-3.5 text-neutral font-medium truncate max-w-[130px]">
                {creatorName}
            </TableCell>

            {/* Disponibilidad */}
            <TableCell className="w-[18%] px-4 py-3.5 text-neutral font-medium text-xs">
                {formatDisponibilidad(file)}
            </TableCell>

            {/* Estado */}
            <TableCell className="w-[12%] px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                {estado === 'Visible' && (
                    <button
                        type="button"
                        disabled={isToggling}
                        onClick={(e) => onToggleVisibility(file, e)}
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-micro font-bold bg-success-bg text-success border border-success-border shadow-2xs hover:bg-success/10 transition-colors cursor-pointer disabled:opacity-50"
                        title="Visible para estudiantes. Haz clic para ocultar."
                    >
                        Visible
                    </button>
                )}
                {estado === 'Programado' && (
                    <button
                        type="button"
                        disabled={isToggling}
                        onClick={(e) => onToggleVisibility(file, e)}
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-micro font-bold bg-warning-bg text-warning border border-warning-border shadow-2xs hover:bg-warning/10 transition-colors cursor-pointer disabled:opacity-50"
                        title="Programado para liberarse automáticamente. Haz clic para publicar ahora."
                    >
                        Programado
                    </button>
                )}
                {estado === 'Oculto' && (
                    <button
                        type="button"
                        disabled={isToggling}
                        onClick={(e) => onToggleVisibility(file, e)}
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-micro font-bold bg-tertiary text-neutral border border-border shadow-2xs hover:bg-border/60 transition-colors cursor-pointer disabled:opacity-50"
                        title="Oculto para estudiantes. Haz clic para publicar."
                    >
                        Oculto
                    </button>
                )}
            </TableCell>

            {/* Acciones */}
            <TableCell align="right" className="w-[20%] px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-end gap-1.5 sm:gap-2">
                    {/* Botón Rápido Alternar Visibilidad */}
                    <button
                        type="button"
                        onClick={(e) => onToggleVisibility(file, e)}
                        disabled={isToggling}
                        className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors shadow-2xs cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-primary ${
                            estado === 'Visible'
                                ? 'bg-success hover:bg-success/90 text-white'
                                : 'bg-tertiary hover:bg-border/80 text-body border border-border'
                        }`}
                        title={
                            estado === 'Visible'
                                ? 'Ocultar archivo a estudiantes'
                                : 'Hacer visible inmediatamente para estudiantes'
                        }
                        aria-label={
                            estado === 'Visible'
                                ? `Ocultar archivo ${file.nombre} a estudiantes`
                                : `Hacer archivo ${file.nombre} visible para estudiantes`
                        }
                    >
                        {estado === 'Visible' ? <EyeIcon size={16} /> : <EyeOffIcon size={16} />}
                    </button>

                    {/* Botón Alternar Material Oficial Destacado */}
                    {onToggleFeatured && (file.tipo_documento === 'DOCUMENTO' || file.tipo_documento === 'INSTRUMENTO') && (
                        <button
                            type="button"
                            onClick={(e) => onToggleFeatured(file, e)}
                            disabled={isTogglingFeatured}
                            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors shadow-2xs cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-primary ${
                                file.es_destacado
                                    ? 'bg-warning-bg hover:bg-warning-bg/80 text-warning border border-warning-border'
                                    : 'bg-tertiary hover:bg-border/80 text-body border border-border'
                            }`}
                            title={
                                file.es_destacado
                                    ? 'Quitar condición de material oficial destacado'
                                    : `Marcar como ${file.tipo_documento === 'DOCUMENTO' ? 'Documento Oficial' : 'Instrumento Oficial'} destacado`
                            }
                            aria-label={
                                file.es_destacado
                                    ? `Quitar condición destacada de ${file.nombre}`
                                    : `Marcar ${file.nombre} como material oficial destacado`
                            }
                        >
                            <SparklesIcon size={16} className={file.es_destacado ? 'text-warning' : ''} />
                        </button>
                    )}

                    {/* Botón Editar Plantilla (si origen === 'PLANTILLA' o 'IA' o tiene datos_plantilla) */}
                    {(file.origen === 'PLANTILLA' || file.origen === 'IA' || !!file.datos_plantilla) && (
                        <a
                            href={`/docente/curso/${courseId}/evaluacion/${evalId}/plantilla?archivoId=${file.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="w-8 h-8 rounded-lg bg-secondary text-primary hover:bg-primary hover:text-white border border-secondary flex items-center justify-center transition-colors shadow-2xs cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
                            title="Editar plantilla y regenerar PDF"
                            aria-label={`Editar plantilla de ${file.nombre}`}
                        >
                            <FileSlidersIcon size={16} />
                        </a>
                    )}

                    {/* Botón Descargar Directa (Azul) */}
                    {!isExternalVideo && (
                        <button
                            type="button"
                            onClick={(e) => onDownload(file, e)}
                            disabled={isDownloading}
                            className="w-8 h-8 rounded-lg bg-primary hover:bg-primary-hover text-white flex items-center justify-center transition-colors shadow-2xs cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-primary"
                            title="Descargar archivo directamente"
                            aria-label={`Descargar archivo ${file.nombre}`}
                        >
                            <DownloadIcon size={16} />
                        </button>
                    )}

                    {/* Botón Borrar (Rojo) */}
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onDeleteClick(file);
                        }}
                        className="w-8 h-8 rounded-lg bg-error hover:bg-error/80 text-white flex items-center justify-center transition-colors shadow-2xs cursor-pointer focus-visible:outline-2 focus-visible:outline-error"
                        title="Eliminar archivo"
                        aria-label={`Eliminar archivo ${file.nombre}`}
                    >
                        <Trash2Icon size={16} />
                    </button>

                    {/* Botón Configuración (Gris) */}
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onSettingsClick(file);
                        }}
                        className="w-8 h-8 rounded-lg bg-neutral hover:bg-neutral/80 text-white flex items-center justify-center transition-colors shadow-2xs cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
                        title="Configurar archivo"
                        aria-label={`Configurar archivo ${file.nombre}`}
                    >
                        <SettingsIcon size={16} />
                    </button>
                </div>
            </TableCell>
        </TableRow>
    );
};
