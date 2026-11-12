import React, { useState, useEffect } from 'react';
import { EvaluationService } from '@services/EvaluationService';
import { FileService } from '@services/FileService';
import { FileViewerModal } from '@components/archivos/viewer';
import { ListPagination } from '@components/ui';
import { usePagination } from '@core/hooks/usePagination';
import { EvaluationQrModal } from './EvaluationQrModal';
import { formatTipoDoc, formatFecha } from '@core/utils/formatters';
import {
    FileTextIcon,
    FileSlidersIcon,
    SparklesIcon,
    EyeIcon,
    EyeOffIcon,
    ArrowRightIcon,
    PlusIcon,
    BookOpenIcon,
    InfoIcon,
    CheckIcon,
    FolderIcon,
    CalendarIcon,
    DownloadIcon,
    CircleCheckIcon,
    ScanQrCodeIcon,
} from '@components/icons/react/Icons';
import type { Evaluacion, Archivo } from '@core/types/database.types';

interface EvaluacionInicioViewProps {
    courseId: string;
    evalId: string;
}

export const EvaluacionInicioView: React.FC<EvaluacionInicioViewProps> = ({
    courseId,
    evalId,
}) => {
    const [evaluacion, setEvaluacion] = useState<Evaluacion | null>(null);
    const [files, setFiles] = useState<Archivo[]>([]);
    const [loading, setLoading] = useState(true);
    const [viewerFile, setViewerFile] = useState<Archivo | null>(null);
    const [isViewerOpen, setIsViewerOpen] = useState(false);
    const [isQrModalOpen, setIsQrModalOpen] = useState(false);

    const loadData = async () => {
        try {
            setLoading(true);
            const [evalData, filesData] = await Promise.all([
                EvaluationService.getEvaluationById(evalId),
                FileService.getFilesByEvaluation(evalId),
            ]);
            setEvaluacion(evalData);
            setFiles(filesData);
        } catch (err) {
            console.error('[EvaluacionInicioView] Error cargando datos:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (evalId) {
            loadData();
        }
    }, [evalId]);

    const handleOpenFile = (file: Archivo) => {
        setViewerFile(file);
        setIsViewerOpen(true);
    };

    const supportFiles = files.filter((f) => f.tipo_documento === 'APOYO');
    const supportPagination = usePagination(supportFiles, 6, [evalId]);

    if (loading) {
        return (
            <div className="flex flex-col gap-6 w-full max-w-7xl mx-auto animate-pulse">
                <div className="bg-surface border border-border rounded-3xl p-8 h-40 shadow-2xs" />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-surface border border-border rounded-2xl p-6 h-64" />
                    <div className="bg-surface border border-border rounded-2xl p-6 h-64" />
                </div>
            </div>
        );
    }

    if (!evaluacion) {
        return (
            <div className="bg-surface border border-border rounded-3xl p-10 text-center flex flex-col items-center gap-4">
                <p className="text-neutral">No se pudo encontrar la evaluación solicitada.</p>
                <a
                    href={`/docente/curso/${courseId}/evaluaciones`}
                    className="px-4 py-2 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary transition-colors"
                >
                    Volver a Evaluaciones
                </a>
            </div>
        );
    }

    // Identificar archivos destacados oficiales
    const documents = files.filter((f) => f.tipo_documento === 'DOCUMENTO');
    const instruments = files.filter((f) => f.tipo_documento === 'INSTRUMENTO');

    // El destacado oficial es el que tiene es_destacado = true, o el primero de la lista como fallback
    const officialDocument = documents.find((f) => f.es_destacado) || (documents.length === 1 ? documents[0] : null);
    const officialInstrument = instruments.find((f) => f.es_destacado) || (instruments.length === 1 ? instruments[0] : null);

    return (
        <div className="flex flex-col gap-8 w-full max-w-7xl mx-auto">
            {/* Cabecera / Hero de la Evaluación */}
            <div className="bg-surface border border-border rounded-3xl p-6 sm:p-8 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold px-3 py-1 bg-primary/10 text-primary rounded-full uppercase tracking-wider">
                            {formatTipoDoc(evaluacion.tipo)}
                        </span>
                        {evaluacion.estado === 'VISIBLE' ? (
                            <span className="text-xs font-semibold px-2.5 py-1 bg-success-bg text-success border border-success-border rounded-full flex items-center gap-1">
                                <EyeIcon size={13} />
                                Visible para Estudiantes
                            </span>
                        ) : (
                            <span className="text-xs font-semibold px-2.5 py-1 bg-warning-bg text-warning border border-warning-border rounded-full flex items-center gap-1">
                                <EyeOffIcon size={13} />
                                Oculta (Borrador)
                            </span>
                        )}
                        <span className="text-xs text-neutral flex items-center gap-1 ml-1 font-mono">
                            /e/{evaluacion.slug_url}
                        </span>
                    </div>

                    <h1 className="text-2xl sm:text-3xl font-extrabold text-heading tracking-tight">
                        {evaluacion.titulo}
                    </h1>

                    <p className="text-sm text-neutral">
                        Panel de completitud y materiales oficiales de la evaluación.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <button
                        type="button"
                        onClick={() => setIsQrModalOpen(true)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-surface text-heading font-semibold text-sm hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary transition-colors cursor-pointer"
                        title="Ver, descargar y proyectar código QR de la evaluación"
                    >
                        <ScanQrCodeIcon size={18} className="text-primary" />
                        <span>Código QR</span>
                    </button>

                    <a
                        href={`/docente/curso/${courseId}/evaluacion/${evalId}/archivos`}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white font-semibold text-sm hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary transition-colors shadow-xs"
                    >
                        <FileSlidersIcon size={18} />
                        <span>Gestionar Archivos</span>
                    </a>
                </div>
            </div>

            {/* Tablero de Completitud Pedagógica: Dos Hero Cards Principales */}
            <div className="flex flex-col gap-4">
                <div>
                    <h2 className="text-lg font-bold text-heading">
                        Estructura Oficial de la Evaluación
                    </h2>
                    <p className="text-xs text-neutral">
                        Una evaluación académicamente completa requiere de un documento de evaluación y un instrumento formal de corrección (pauta o rúbrica).
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Hero Card 1: Documento Oficial */}
                    <div className="bg-surface border border-border rounded-3xl p-6 shadow-xs flex flex-col justify-between gap-5 relative overflow-hidden">
                        <div className="flex flex-col gap-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-primary px-3 py-1 bg-primary/10 rounded-full uppercase tracking-wider flex items-center gap-1.5">
                                    <FileTextIcon size={14} />
                                    Documento Oficial
                                </span>
                                {officialDocument ? (
                                    <span className="text-xs font-semibold text-success bg-success-bg border border-success-border px-2.5 py-0.5 rounded-full flex items-center gap-1">
                                        <CircleCheckIcon size={13} />
                                        Asignado
                                    </span>
                                ) : (
                                    <span className="text-xs font-semibold text-warning bg-warning-bg border border-warning-border px-2.5 py-0.5 rounded-full">
                                        Pendiente
                                    </span>
                                )}
                            </div>

                            {officialDocument ? (
                                <div className="flex flex-col gap-2 mt-2">
                                    <h3 className="text-lg font-bold text-heading line-clamp-1">
                                        {officialDocument.nombre}
                                    </h3>
                                    <div className="flex flex-wrap items-center gap-3 text-xs text-neutral">
                                        <span className="px-2 py-0.5 rounded bg-secondary uppercase font-semibold text-heading">
                                            {officialDocument.tipo_mime.split('/')[1] || 'DOC'}
                                        </span>
                                        <span className="tabular-nums">Subido el {formatFecha(officialDocument.created_at)}</span>
                                        <span>•</span>
                                        <span className="font-semibold text-heading">
                                            {officialDocument.estado_visibilidad}
                                        </span>
                                    </div>
                                    <p className="text-xs text-neutral mt-1">
                                        Este es el enunciado principal que se recomendará prioritariamente a los estudiantes al escanear el QR.
                                    </p>
                                </div>
                            ) : (
                                <div className="flex flex-col gap-2 mt-2">
                                    <h3 className="text-base font-bold text-heading">
                                        No hay documento oficial destacado
                                    </h3>
                                    <p className="text-xs text-neutral">
                                        Sube el enunciado de la prueba, proyecto o taller para que los estudiantes puedan acceder a las instrucciones.
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className="pt-4 border-t border-border flex items-center justify-between gap-3">
                            {officialDocument ? (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => handleOpenFile(officialDocument)}
                                        className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary transition-colors shadow-xs cursor-pointer"
                                    >
                                        Previsualizar Documento
                                    </button>
                                    <a
                                        href={`/docente/curso/${courseId}/evaluacion/${evalId}/archivos`}
                                        className="text-xs font-semibold text-neutral hover:text-heading transition-colors"
                                    >
                                        Cambiar archivo oficial
                                    </a>
                                </>
                            ) : (
                                <div className="flex items-center gap-2 w-full">
                                    <a
                                        href={`/docente/curso/${courseId}/evaluacion/${evalId}/archivos`}
                                        className="flex-1 py-2.5 px-3 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary text-center transition-colors shadow-xs"
                                    >
                                        Subir Documento
                                    </a>
                                    <a
                                        href={`/docente/curso/${courseId}/evaluacion/${evalId}/generar-ia`}
                                        className="py-2.5 px-3 rounded-xl border border-border bg-surface text-heading text-xs font-semibold hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary transition-colors flex items-center gap-1.5"
                                    >
                                        <SparklesIcon size={14} className="text-primary" />
                                        <span>Generar con IA</span>
                                    </a>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Hero Card 2: Instrumento Oficial (Rúbrica o Pauta) */}
                    <div className="bg-surface border border-border rounded-3xl p-6 shadow-xs flex flex-col justify-between gap-5 relative overflow-hidden">
                        <div className="flex flex-col gap-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-primary px-3 py-1 bg-primary/10 rounded-full uppercase tracking-wider flex items-center gap-1.5">
                                    <FileSlidersIcon size={14} />
                                    Pauta o Rúbrica Oficial
                                </span>
                                {officialInstrument ? (
                                    <span className="text-xs font-semibold text-success bg-success-bg border border-success-border px-2.5 py-0.5 rounded-full flex items-center gap-1">
                                        <CircleCheckIcon size={13} />
                                        Asignado
                                    </span>
                                ) : (
                                    <span className="text-xs font-semibold text-warning bg-warning-bg border border-warning-border px-2.5 py-0.5 rounded-full">
                                        Recomendado
                                    </span>
                                )}
                            </div>

                            {officialInstrument ? (
                                <div className="flex flex-col gap-2 mt-2">
                                    <h3 className="text-lg font-bold text-heading line-clamp-1">
                                        {officialInstrument.nombre}
                                    </h3>
                                    <div className="flex flex-wrap items-center gap-3 text-xs text-neutral">
                                        <span className="px-2 py-0.5 rounded bg-secondary uppercase font-semibold text-heading">
                                            {officialInstrument.tipo_mime.split('/')[1] || 'DOC'}
                                        </span>
                                        <span className="tabular-nums">Subido el {formatFecha(officialInstrument.created_at)}</span>
                                        <span>•</span>
                                        <span className="font-semibold text-heading">
                                            {officialInstrument.estado_visibilidad}
                                        </span>
                                    </div>
                                    <p className="text-xs text-neutral mt-1">
                                        Pauta o rúbrica oficial vinculada. Los estudiantes podrán consultarla para autoevaluarse y conocer los criterios de calificación.
                                    </p>
                                </div>
                            ) : (
                                <div className="flex flex-col gap-2 mt-2">
                                    <div className="bg-primary/5 border border-primary/15 rounded-2xl p-4 flex flex-col gap-2">
                                        <h4 className="text-sm font-bold text-heading flex items-center gap-1.5">
                                            <SparklesIcon size={16} />
                                            ¡Agrega una Rúbrica!
                                        </h4>
                                        <p className="text-xs text-neutral leading-relaxed">
                                            Las pautas y rúbricas de evaluación clarifican los criterios de corrección, reducen las consultas repetitivas de los alumnos y fomentan la retroalimentación constructiva.
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="pt-4 border-t border-border flex items-center justify-between gap-3">
                            {officialInstrument ? (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => handleOpenFile(officialInstrument)}
                                        className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary transition-colors shadow-xs cursor-pointer"
                                    >
                                        Previsualizar Instrumento
                                    </button>
                                    <a
                                        href={`/docente/curso/${courseId}/evaluacion/${evalId}/archivos`}
                                        className="text-xs font-semibold text-neutral hover:text-heading transition-colors"
                                    >
                                        Cambiar instrumento oficial
                                    </a>
                                </>
                            ) : (
                                <div className="flex flex-wrap items-center gap-2 w-full">
                                    <a
                                        href={`/docente/curso/${courseId}/evaluacion/${evalId}/generar-ia`}
                                        className="flex-1 py-2.5 px-3 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary text-center transition-colors flex items-center justify-center gap-1.5 shadow-xs"
                                    >
                                        <SparklesIcon size={14} />
                                        <span>Generar con IA</span>
                                    </a>
                                    <a
                                        href={`/docente/curso/${courseId}/evaluacion/${evalId}/plantillas`}
                                        className="py-2.5 px-3 rounded-xl border border-border bg-surface text-heading text-xs font-semibold hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary transition-colors"
                                    >
                                        Crear Rúbrica
                                    </a>
                                    <a
                                        href={`/docente/curso/${courseId}/evaluacion/${evalId}/archivos`}
                                        className="py-2.5 px-3 rounded-xl border border-border bg-surface text-heading text-xs font-semibold hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary transition-colors"
                                    >
                                        Subir Archivo
                                    </a>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Materiales de Apoyo y Recursos Secundarios */}
            <div className="bg-surface border border-border rounded-3xl p-6 shadow-xs flex flex-col gap-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-base font-bold text-heading">
                            Materiales de Apoyo y Recursos Complementarios
                        </h3>
                        <p className="text-xs text-neutral">
                            {supportFiles.length === 1
                                ? '1 recurso de apoyo registrado'
                                : <span className="tabular-nums">{supportFiles.length} recursos de apoyo registrados</span>}
                        </p>
                    </div>
                    <a
                        href={`/docente/curso/${courseId}/evaluacion/${evalId}/archivos`}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                    >
                        <span>Ver todos los archivos</span>
                        <ArrowRightIcon size={14} />
                    </a>
                </div>

                {supportFiles.length === 0 ? (
                    <div className="bg-secondary/30 border border-border rounded-2xl p-5 text-center text-xs text-neutral">
                        No has adjuntado guías de ejercicios, enlaces multimedia ni lecturas complementarias.
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {supportPagination.paginatedItems.map((file) => (
                                <button
                                    key={file.id}
                                    type="button"
                                    onClick={() => handleOpenFile(file)}
                                    className="bg-secondary/30 hover:bg-secondary border border-border/80 rounded-xl p-3 text-left transition-colors flex items-center justify-between gap-3 group cursor-pointer"
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className="w-8 h-8 rounded-lg bg-surface border border-border flex items-center justify-center text-primary shrink-0">
                                            <BookOpenIcon size={14} />
                                        </div>
                                        <div className="min-w-0">
                                            <span className="text-xs font-bold text-heading block truncate group-hover:text-primary transition-colors">
                                                {file.nombre}
                                            </span>
                                            <span className="text-[11px] text-neutral block">
                                                {file.tipo_mime.split('/')[1] || 'ARCHIVO'}
                                            </span>
                                        </div>
                                    </div>
                                    <ArrowRightIcon size={14} className="text-neutral group-hover:text-primary transition-colors shrink-0" />
                                </button>
                            ))}
                        </div>
                        <ListPagination
                            currentPage={supportPagination.currentPage}
                            totalPages={supportPagination.totalPages}
                            startIndex={supportPagination.startIndex}
                            endIndex={supportPagination.endIndex}
                            totalItems={supportPagination.totalItems}
                            hasPrevPage={supportPagination.hasPrevPage}
                            hasNextPage={supportPagination.hasNextPage}
                            onPrevPage={supportPagination.prevPage}
                            onNextPage={supportPagination.nextPage}
                            label="materiales de apoyo"
                        />
                    </>
                )}
            </div>

            {/* Accesos Rápidos a Funcionalidades */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <a
                    href={`/docente/curso/${courseId}/evaluacion/${evalId}/generar-ia`}
                    className="bg-surface border border-border rounded-2xl p-5 shadow-xs hover:shadow-sm transition-all flex flex-col justify-between gap-3 group"
                >
                    <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                        <SparklesIcon size={20} />
                    </div>
                    <div>
                        <h4 className="text-sm font-bold text-heading group-hover:text-primary transition-colors">
                            Generación Inteligente con IA
                        </h4>
                        <p className="text-xs text-neutral mt-0.5">
                            Diseña documentos o instrumentos adaptados a los contenidos con asistencia de modelos LLM.
                        </p>
                    </div>
                </a>

                <a
                    href={`/docente/curso/${courseId}/evaluacion/${evalId}/plantillas`}
                    className="bg-surface border border-border rounded-2xl p-5 shadow-xs hover:shadow-sm transition-all flex flex-col justify-between gap-3 group"
                >
                    <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                        <FileTextIcon size={20} />
                    </div>
                    <div>
                        <h4 className="text-sm font-bold text-heading group-hover:text-primary transition-colors">
                            Constructor de Plantillas
                        </h4>
                        <p className="text-xs text-neutral mt-0.5">
                            Crea y edita rúbricas interactivas y certámenes estructurados en formato visual de bloques.
                        </p>
                    </div>
                </a>

                <a
                    href={`/docente/curso/${courseId}/evaluacion/${evalId}/archivos`}
                    className="bg-surface border border-border rounded-2xl p-5 shadow-xs hover:shadow-sm transition-all flex flex-col justify-between gap-3 group"
                >
                    <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                        <FileSlidersIcon size={20} />
                    </div>
                    <div>
                        <h4 className="text-sm font-bold text-heading group-hover:text-primary transition-colors">
                            Repositorio y Estampado QR
                        </h4>
                        <p className="text-xs text-neutral mt-0.5">
                            Administra visibilidad, descarga copias limpias y estampa códigos QR en tus archivos PDF.
                        </p>
                    </div>
                </a>
            </div>

            {/* Modal Previsualizador de Archivos */}
            {viewerFile && (
                <FileViewerModal
                    file={viewerFile}
                    isOpen={isViewerOpen}
                    onClose={() => {
                        setIsViewerOpen(false);
                        setViewerFile(null);
                    }}
                    apiEndpoint="/api/docente/archivos"
                    evaluationTitle={evaluacion.titulo}
                />
            )}

            {/* Modal Código QR de la Evaluación */}
            <EvaluationQrModal
                evaluation={evaluacion}
                isOpen={isQrModalOpen}
                onClose={() => setIsQrModalOpen(false)}
            />
        </div>
    );
};
