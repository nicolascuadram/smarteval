import React, { useState, useEffect } from 'react';
import { useAuth } from '@core/hooks/useAuth';
import { usePagination } from '@core/hooks/usePagination';
import { ListPagination } from '@components/ui';
import { CourseService } from '@services/CourseService';
import { CourseQrModal } from '@components/cursos/CourseQrModal';
import { CreateEvalModal } from '@components/evaluaciones/CreateEvalModal';
import { EvaluationQrModal } from '@components/evaluaciones/EvaluationQrModal';
import { formatTipoDoc } from '@core/utils/formatters';
import {
    ScanQrCodeIcon,
    PlusIcon,
    FolderIcon,
    EyeIcon,
    EyeOffIcon,
    UsersIcon,
    GraduationCapIcon,
    CalendarIcon,
    ArrowRightIcon,
    InfoIcon,
    ShieldAlertIcon,
    CircleCheckIcon,
    ChartColumnIcon,
} from '@components/icons/react/Icons';
import type { Curso, Evaluacion } from '@core/types/database.types';

interface CursoInicioViewProps {
    courseId: string;
}

interface EvaluationWithMetrics extends Evaluacion {
    totalAccesses: number;
    qrAccesses: number;
    directAccesses: number;
}

interface HealthMetricsState {
    totalEvaluations: number;
    visibleEvaluations: number;
    hiddenEvaluations: number;
    totalAccessCount: number;
    qrAccessCount: number;
    directAccessCount: number;
    studentsEnrolledCount: number;
    hasTeachingAssistant: boolean;
    isPublic: boolean;
    evaluationsWithAccess: EvaluationWithMetrics[];
}

export const CursoInicioView: React.FC<CursoInicioViewProps> = ({ courseId }) => {
    const { user, loading: authLoading } = useAuth();
    const [course, setCourse] = useState<Curso | null>(null);
    const [metrics, setMetrics] = useState<HealthMetricsState | null>(null);
    const [loading, setLoading] = useState(true);
    const [isQrOpen, setIsQrOpen] = useState(false);
    const [selectedEvalQr, setSelectedEvalQr] = useState<Evaluacion | null>(null);
    const [isCreateEvalOpen, setIsCreateEvalOpen] = useState(false);

    const loadData = async () => {
        try {
            setLoading(true);
            const [courseData, metricsData] = await Promise.all([
                CourseService.getCourseById(courseId),
                CourseService.getCourseHealthMetrics(courseId),
            ]);
            setCourse(courseData);
            setMetrics(metricsData as HealthMetricsState);
        } catch (err) {
            console.error('[CursoInicioView] Error cargando información:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!authLoading && courseId) {
            loadData();
        }
    }, [authLoading, courseId]);

    const handleEvalCreated = (newEval: Evaluacion) => {
        window.location.href = `/docente/curso/${courseId}/evaluacion/${newEval.id}`;
    };

    const visibleEvals = metrics?.evaluationsWithAccess.filter((e) => e.estado === 'VISIBLE') || [];
    const evalPagination = usePagination(visibleEvals, 4, [courseId]);

    if (loading) {
        return (
            <div className="flex flex-col gap-6 w-full max-w-7xl mx-auto animate-pulse">
                <div className="bg-surface border border-border rounded-3xl p-8 h-44 shadow-2xs" />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="bg-surface border border-border rounded-2xl p-5 h-28" />
                    ))}
                </div>
            </div>
        );
    }

    if (!course) {
        return (
            <div className="bg-surface border border-border rounded-3xl p-10 text-center flex flex-col items-center gap-4">
                <p className="text-neutral">No se pudo cargar la información del curso.</p>
                <a
                    href="/docente/cursos"
                    className="px-4 py-2 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary transition-colors"
                >
                    Volver a mis Cursos
                </a>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-8 w-full max-w-7xl mx-auto">
            {/* Header / Hero del Curso */}
            <div className="bg-surface border border-border rounded-3xl p-6 sm:p-8 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        {course.codigo && (
                            <span className="text-xs font-bold px-3 py-1 bg-primary/10 text-primary rounded-full uppercase tracking-wider">
                                {course.codigo}
                            </span>
                        )}
                        <span className="text-xs font-semibold px-2.5 py-1 bg-secondary text-neutral rounded-full flex items-center gap-1 tabular-nums">
                            <CalendarIcon size={13} />
                            Período {course.periodo}
                        </span>
                        {metrics?.isPublic ? (
                            <span className="text-xs font-semibold px-2.5 py-1 bg-tertiary text-heading rounded-full border border-border">
                                Acceso Público
                            </span>
                        ) : (
                            <span className="text-xs font-semibold px-2.5 py-1 bg-primary/10 text-primary rounded-full">
                                Lista Restringida (<span className="tabular-nums">{metrics?.studentsEnrolledCount}</span> alumnos)
                            </span>
                        )}
                    </div>

                    <h1 className="text-2xl sm:text-3xl font-extrabold text-heading tracking-tight">
                        {course.nombre}
                    </h1>

                    <p className="text-sm text-neutral max-w-2xl">
                        {course.descripcion || 'Sin descripción detallada ingresada para esta asignatura.'}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <button
                        type="button"
                        onClick={() => setIsQrOpen(true)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-surface text-heading font-semibold text-sm hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary transition-colors cursor-pointer"
                        title="Ver y proyectar código QR del curso"
                    >
                        <ScanQrCodeIcon size={18} className="text-primary" />
                        <span>Código QR</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setIsCreateEvalOpen(true)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white font-semibold text-sm hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary transition-colors shadow-xs cursor-pointer"
                    >
                        <PlusIcon size={18} />
                        <span>Nueva Evaluación</span>
                    </button>
                </div>
            </div>

            {/* Tarjetas de Métricas Resumen */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-3">
                    <div className="flex items-center justify-between text-neutral">
                        <span className="text-xs font-semibold uppercase tracking-wider">Evaluaciones Visibles</span>
                        <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                            <EyeIcon size={16} />
                        </div>
                    </div>
                    <div>
                        <div className="text-2xl font-extrabold text-heading tabular-nums">
                            {metrics?.visibleEvaluations ?? 0}
                            <span className="text-sm font-medium text-neutral ml-1.5 tabular-nums">
                                / {metrics?.totalEvaluations ?? 0} totales
                            </span>
                        </div>
                        <p className="text-xs text-neutral mt-0.5 tabular-nums">
                            {metrics?.hiddenEvaluations ?? 0} en borrador / ocultas
                        </p>
                    </div>
                </div>

                <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-3">
                    <div className="flex items-center justify-between text-neutral">
                        <span className="text-xs font-semibold uppercase tracking-wider">Accesos Estudiantiles</span>
                        <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                            <ChartColumnIcon size={16} />
                        </div>
                    </div>
                    <div>
                        <div className="text-2xl font-extrabold text-heading tabular-nums">
                            {metrics?.totalAccessCount ?? 0}
                        </div>
                        <p className="text-xs text-neutral mt-0.5">
                            Interacciones registradas en el curso
                        </p>
                    </div>
                </div>

                <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-3">
                    <div className="flex items-center justify-between text-neutral">
                        <span className="text-xs font-semibold uppercase tracking-wider">Vía de Acceso</span>
                        <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                            <ScanQrCodeIcon size={16} />
                        </div>
                    </div>
                    <div>
                        <div className="text-2xl font-extrabold text-heading tabular-nums">
                            {metrics?.qrAccessCount ?? 0}
                            <span className="text-xs font-normal text-neutral ml-1 tabular-nums">
                                QR ({metrics?.totalAccessCount ? Math.round(((metrics.qrAccessCount) / metrics.totalAccessCount) * 100) : 0}%)
                            </span>
                        </div>
                        <p className="text-xs text-neutral mt-0.5 tabular-nums">
                            {metrics?.directAccessCount ?? 0} por enlace directo
                        </p>
                    </div>
                </div>

                <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-3">
                    <div className="flex items-center justify-between text-neutral">
                        <span className="text-xs font-semibold uppercase tracking-wider">Nómina de Estudiantes</span>
                        <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                            <GraduationCapIcon size={16} />
                        </div>
                    </div>
                    <div>
                        <div className="text-2xl font-extrabold text-heading">
                            {metrics?.isPublic ? 'Pública' : <span className="tabular-nums">{metrics?.studentsEnrolledCount} Alumnos</span>}
                        </div>
                        <p className="text-xs text-neutral mt-0.5">
                            {metrics?.hasTeachingAssistant ? 'Ayudante asignado' : 'Sin ayudante de cátedra'}
                        </p>
                    </div>
                </div>
            </div>

            {/* Alertas Proactivas Pedagógicas */}
            <div className="flex flex-col gap-3">
                {metrics?.totalEvaluations === 0 && (
                    <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-3.5">
                            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                                <FolderIcon size={20} />
                            </div>
                            <div className="flex flex-col gap-0.5">
                                <h3 className="text-sm font-bold text-heading">
                                    Aún no has creado evaluaciones para esta asignatura
                                </h3>
                                <p className="text-xs text-neutral max-w-2xl">
                                    Crea tu primera prueba, proyecto o taller para estructurar los instrumentos de evaluación y compartir el repositorio con los alumnos.
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsCreateEvalOpen(true)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[36px] rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary transition-colors shrink-0 shadow-xs cursor-pointer"
                        >
                            <PlusIcon size={14} />
                            <span>Crear Primera Evaluación</span>
                        </button>
                    </div>
                )}

                {metrics && metrics.totalEvaluations > 0 && metrics.visibleEvaluations === 0 && (
                    <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-3.5">
                            <div className="w-10 h-10 rounded-xl bg-warning-bg text-warning border border-warning-border flex items-center justify-center shrink-0 mt-0.5">
                                <EyeOffIcon size={20} />
                            </div>
                            <div className="flex flex-col gap-0.5">
                                <h3 className="text-sm font-bold text-heading">
                                    Todas tus evaluaciones se encuentran en estado oculto
                                </h3>
                                <p className="text-xs text-neutral max-w-2xl">
                                    Los estudiantes no pueden visualizar ningún material ni escanear sus códigos QR mientras la evaluación no se encuentre en estado Visible.
                                </p>
                            </div>
                        </div>
                        <a
                            href={`/docente/curso/${courseId}/evaluaciones`}
                            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[36px] rounded-xl border border-border bg-surface text-heading text-xs font-semibold hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary transition-colors shrink-0"
                        >
                            <span>Gestionar Visibilidad</span>
                            <ArrowRightIcon size={14} />
                        </a>
                    </div>
                )}

                {metrics?.isPublic && (
                    <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-3.5">
                            <div className="w-10 h-10 rounded-xl bg-secondary text-primary flex items-center justify-center shrink-0 mt-0.5">
                                <InfoIcon size={20} />
                            </div>
                            <div className="flex flex-col gap-0.5">
                                <h3 className="text-sm font-bold text-heading">
                                    Modalidad de Acceso Público Activa
                                </h3>
                                <p className="text-xs text-neutral max-w-2xl">
                                    Cualquier estudiante institucional puede acceder al curso. Si requieres limitar el acceso únicamente a tus alumnos matriculados, sube tu lista oficial CSV o de correos institucionales.
                                </p>
                            </div>
                        </div>
                        <a
                            href={`/docente/curso/${courseId}/estudiantes`}
                            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[36px] rounded-xl border border-border bg-surface text-heading text-xs font-semibold hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary transition-colors shrink-0"
                        >
                            <span>Agregar Lista Blanca</span>
                            <ArrowRightIcon size={14} />
                        </a>
                    </div>
                )}

                {!metrics?.hasTeachingAssistant && (
                    <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-3.5">
                            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                                <UsersIcon size={20} />
                            </div>
                            <div className="flex flex-col gap-0.5">
                                <h3 className="text-sm font-bold text-heading">
                                    Recomendación: Asigna un Ayudante de Cátedra
                                </h3>
                                <p className="text-xs text-neutral max-w-2xl">
                                    Puedes incorporar a un alumno destacado como ayudante para apoyar en la subida de pautas y revisión de materiales en el aula.
                                </p>
                            </div>
                        </div>
                        <a
                            href={`/docente/curso/${courseId}/gestores`}
                            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[36px] rounded-xl border border-border bg-surface text-heading text-xs font-semibold hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary transition-colors shrink-0"
                        >
                            <span>Asignar Ayudante</span>
                            <ArrowRightIcon size={14} />
                        </a>
                    </div>
                )}
            </div>

            {/* Evaluaciones Visibles y Accesos */}
            <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-bold text-heading">
                            Evaluaciones Visibles para Estudiantes
                        </h2>
                        <p className="text-xs text-neutral">
                            Materiales actualmente disponibles para escaneo y descarga por parte de los alumnos.
                        </p>
                    </div>
                    <a
                        href={`/docente/curso/${courseId}/evaluaciones`}
                        className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
                    >
                        <span>Todas las evaluaciones</span>
                        <ArrowRightIcon size={14} />
                    </a>
                </div>

                {visibleEvals.length === 0 ? (
                    <div className="bg-surface border border-dashed border-border rounded-2xl p-8 text-center text-sm text-neutral">
                        No hay evaluaciones visibles en este momento.{' '}
                        <a
                            href={`/docente/curso/${courseId}/evaluaciones`}
                            className="text-primary font-semibold hover:underline focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-1 rounded"
                        >
                            Crea o publica una evaluación
                        </a>{' '}
                        para ver sus métricas de interacción aquí.
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {evalPagination.paginatedItems.map((ev) => (
                                <div
                                    key={ev.id}
                                    className="bg-surface border border-border rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-4 hover:shadow-sm transition-all group"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                                <FolderIcon size={18} />
                                            </div>
                                            <div>
                                                <span className="text-[11px] font-bold text-primary uppercase tracking-wider">
                                                    {formatTipoDoc(ev.tipo)}
                                                </span>
                                                <a
                                                    href={`/docente/curso/${courseId}/evaluacion/${ev.id}`}
                                                    className="text-base font-bold text-heading group-hover:text-primary transition-colors block line-clamp-1"
                                                >
                                                    {ev.titulo}
                                                </a>
                                            </div>
                                        </div>
                                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-success-bg text-success border border-success-border shrink-0">
                                            Visible
                                        </span>
                                    </div>

                                    <div className="bg-secondary/30 rounded-xl p-3 grid grid-cols-3 text-center gap-2">
                                        <div>
                                            <span className="text-xs text-neutral block">Total</span>
                                            <span className="text-base font-bold text-heading tabular-nums">
                                                {ev.totalAccesses}
                                            </span>
                                        </div>
                                        <div className="border-x border-border/80">
                                            <span className="text-xs text-neutral block">QR</span>
                                            <span className="text-base font-bold text-primary tabular-nums">
                                                {ev.qrAccesses}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-xs text-neutral block">Directo</span>
                                            <span className="text-base font-bold text-heading tabular-nums">
                                                {ev.directAccesses}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between pt-1">
                                        <button
                                            type="button"
                                            onClick={() => setSelectedEvalQr(ev)}
                                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:bg-primary/10 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer min-h-[36px]"
                                            title="Ver, descargar o proyectar código QR de la evaluación"
                                            aria-label={`Código QR de la evaluación ${ev.titulo}`}
                                        >
                                            <ScanQrCodeIcon size={14} />
                                            <span>Código QR</span>
                                        </button>
                                        <a
                                            href={`/docente/curso/${courseId}/evaluacion/${ev.id}`}
                                            className="inline-flex items-center gap-1 text-xs font-bold text-primary group-hover:translate-x-0.5 transition-transform"
                                        >
                                            <span>Abrir Evaluación</span>
                                            <ArrowRightIcon size={14} />
                                        </a>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <ListPagination
                            currentPage={evalPagination.currentPage}
                            totalPages={evalPagination.totalPages}
                            startIndex={evalPagination.startIndex}
                            endIndex={evalPagination.endIndex}
                            totalItems={evalPagination.totalItems}
                            hasPrevPage={evalPagination.hasPrevPage}
                            hasNextPage={evalPagination.hasNextPage}
                            onPrevPage={evalPagination.prevPage}
                            onNextPage={evalPagination.nextPage}
                            label="evaluaciones visibles"
                        />
                    </>
                )}
            </div>

            {/* Modales */}
            {isQrOpen && (
                <CourseQrModal
                    course={course}
                    isOpen={isQrOpen}
                    onClose={() => setIsQrOpen(false)}
                />
            )}

            {selectedEvalQr && (
                <EvaluationQrModal
                    evaluation={selectedEvalQr}
                    courseName={course?.nombre}
                    isOpen={!!selectedEvalQr}
                    onClose={() => setSelectedEvalQr(null)}
                />
            )}

            {isCreateEvalOpen && (
                <CreateEvalModal
                    courseId={courseId}
                    userId={user?.id || ''}
                    isOpen={isCreateEvalOpen}
                    onClose={() => setIsCreateEvalOpen(false)}
                    onCreated={handleEvalCreated}
                />
            )}
        </div>
    );
};
