import React from 'react';
import type { Archivo, EstadoEvaluacion, TipoDocumentoAcademico } from '@core/types/database.types';
import { TableRow, TableCell } from '@components/ui';
import {
    FileSlidersIcon,
    SettingsIcon,
    CircleCheckIcon,
    AlertCircleIcon,
} from '@components/icons/react/Icons';

interface FileRowItemProps {
    file: Archivo;
    courseId: string;
    evalId: string;
    estado: 'Visible' | 'Oculto' | 'Programado';
    evaluationEstado?: EstadoEvaluacion;
    isToggling: boolean;
    isDownloading?: boolean;
    isTogglingFeatured?: boolean;
    onOpenFile: (file: Archivo) => void;
    onToggleVisibility: (file: Archivo, e: React.MouseEvent) => void;
    onToggleFeatured?: (file: Archivo, e: React.MouseEvent) => void;
    onDownload?: (file: Archivo, e: React.MouseEvent) => void;
    onDeleteClick?: (file: Archivo) => void;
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
    evaluationEstado,
    isToggling,
    onOpenFile,
    onToggleVisibility,
    onSettingsClick,
    formatTipoDoc,
    formatOrigen,
    formatDisponibilidad,
    renderFileIcon,
}) => {
    const creatorName = file.gestor?.nombre_completo || 'Jhon Doe';
    const tipoLabel = file.tipo_documento ? formatTipoDoc(file.tipo_documento) : null;
    const origenLabel = file.origen ? formatOrigen(file.origen) : null;

    return (
        <TableRow
            key={file.id}
            onClick={() => onOpenFile(file)}
            className="cursor-pointer"
        >
            {/* Nombre con icono y badges en 2 filas */}
            <TableCell className="w-[46%] px-4 py-3.5">
                <div className="flex items-start gap-3 min-w-0">
                    <div className="shrink-0 mt-0.5">
                        {renderFileIcon(file.tipo_mime)}
                    </div>
                    <div className="flex flex-col min-w-0 flex-1">
                        {/* Fila 1: Nombre completo del archivo (con hasta 2 líneas si es extenso) */}
                        <span
                            className="font-bold text-heading group-hover:text-primary transition-colors line-clamp-2 break-words leading-snug"
                            title={file.nombre}
                        >
                            {file.nombre}
                        </span>

                        {/* Fila 2: Badges informativos ordenados debajo */}
                        <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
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
            <TableCell className="w-[16%] px-4 py-3.5 text-neutral font-medium truncate max-w-[130px]">
                {creatorName}
            </TableCell>

            {/* Disponibilidad */}
            <TableCell className="w-[16%] px-4 py-3.5 text-neutral font-medium text-xs">
                {formatDisponibilidad(file)}
            </TableCell>

            {/* Estado */}
            <TableCell className="w-[12%] px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                {estado === 'Visible' && evaluationEstado === 'OCULTO' && (
                    <div className="relative inline-flex group/vis">
                        <button
                            type="button"
                            disabled={isToggling}
                            onClick={(e) => onToggleVisibility(file, e)}
                            aria-describedby={`vis-tooltip-${file.id}`}
                            aria-label="Visible, pero retenido porque la evaluación está oculta. Haz clic para ocultar."
                            title="La evaluación está oculta; este archivo volverá a ser visible cuando publiques la evaluación"
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-micro font-bold bg-warning-bg text-warning border border-warning-border shadow-2xs hover:bg-warning/10 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-primary"
                        >
                            <AlertCircleIcon size={12} className="shrink-0" aria-hidden="true" />
                            <span>Visible</span>
                        </button>
                        <div
                            id={`vis-tooltip-${file.id}`}
                            role="tooltip"
                            className="pointer-events-none opacity-0 group-hover/vis:opacity-100 group-focus-within/vis:opacity-100 transition-opacity duration-150 absolute right-0 bottom-full mb-2 w-60 rounded-lg bg-heading text-white text-caption px-3 py-2 shadow-lg z-30 whitespace-normal leading-snug"
                        >
                            La evaluación está oculta; este archivo volverá a ser visible cuando publiques la evaluación
                        </div>
                    </div>
                )}
                {estado === 'Visible' && evaluationEstado !== 'OCULTO' && (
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
                        title={
                            evaluationEstado === 'OCULTO'
                                ? 'Programado: al llegar la fecha indicada se publicará automáticamente junto con la evaluación (cascada JIT). Haz clic para publicar ahora.'
                                : 'Programado para liberarse automáticamente. Haz clic para publicar ahora.'
                        }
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
            <TableCell align="right" className="w-[10%] px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-end gap-1.5 sm:gap-2">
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

                    {/* Botón Configuración */}
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onSettingsClick(file);
                        }}
                        className="w-8 h-8 rounded-lg bg-neutral hover:bg-neutral/80 text-white flex items-center justify-center transition-colors shadow-2xs cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
                        title="Configurar archivo y más opciones"
                        aria-label={`Configurar archivo ${file.nombre}`}
                    >
                        <SettingsIcon size={16} />
                    </button>
                </div>
            </TableCell>
        </TableRow>
    );
};
