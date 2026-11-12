import React, { useState, useEffect } from 'react';
import { useAuth } from '@core/hooks/useAuth';
import { usePagination } from '@core/hooks/usePagination';
import { ListPagination } from '@components/ui/ListPagination';
import { CourseService } from '@services/CourseService';
import { getCurrentPeriod, comparePeriods } from '@core/utils/period';
import { CreateCourseModal } from '@components/cursos/CreateCourseModal';
import {
    PlusIcon,
    FolderIcon,
    CalendarIcon,
    ArrowRightIcon,
    GraduationCapIcon,
    HouseIcon,
    SparklesIcon,
    FileTextIcon,
    UsersIcon,
} from '@components/icons/react/Icons';
import type { Curso } from '@core/types/database.types';

export const DocenteInicioView: React.FC = () => {
    const { user, loading: authLoading } = useAuth();
    const [courses, setCourses] = useState<Curso[]>([]);
    const [loading, setLoading] = useState(true);
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [isMounted, setIsMounted] = useState(false);

    useEffect(() => {
        setIsMounted(true);
    }, []);

    const currentPeriod = getCurrentPeriod();

    const fetchCourses = async (teacherId?: string) => {
        try {
            setLoading(true);
            const data = await CourseService.getCoursesByTeacher(teacherId);
            // Ordenar por período descendente y luego por nombre
            const sorted = [...data].sort((a, b) => {
                const cmp = comparePeriods(b.periodo, a.periodo);
                if (cmp !== 0) return cmp;
                return a.nombre.localeCompare(b.nombre);
            });
            setCourses(sorted);
        } catch (error) {
            console.error('[DocenteInicioView] Error cargando cursos:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!authLoading) {
            fetchCourses(user?.id);
        }
    }, [authLoading, user?.id]);

    const handleCourseCreated = (newCourse: Curso) => {
        setCourses((prev) => [newCourse, ...prev]);
        window.location.href = `/docente/curso/${newCourse.id}`;
    };

    const currentPeriodCourses = courses.filter((c) => c.periodo === currentPeriod);
    const otherPeriodCourses = courses.filter((c) => c.periodo !== currentPeriod);
    const currentCoursesPagination = usePagination(currentPeriodCourses, 6);

    return (
        <div className="flex flex-col gap-8 w-full max-w-7xl mx-auto">
            {/* Banner de Bienvenida y Período Activo */}
            <div className="bg-surface border border-border rounded-3xl p-6 sm:p-8 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                        <span className="text-xs font-bold px-3 py-1 bg-primary/10 text-primary rounded-full uppercase tracking-wider flex items-center gap-1.5">
                            <CalendarIcon size={14} />
                            Período Activo {currentPeriod}
                        </span>
                    </div>
                    <h1
                        className="text-2xl sm:text-3xl font-extrabold text-heading tracking-tight"
                        suppressHydrationWarning
                    >
                        Hola, {isMounted && user?.nombre_completo ? user.nombre_completo : 'Docente'}
                    </h1>
                    <p className="text-sm text-neutral max-w-xl">
                        Este es tu centro de operaciones pedagógicas. Gestiona tus asignaturas activas, publica evaluaciones con códigos QR e impulsa instrumentos de evaluación con inteligencia artificial.
                    </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                    <button
                        type="button"
                        onClick={() => setIsCreateOpen(true)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white font-semibold text-sm hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary transition-colors shadow-xs cursor-pointer"
                    >
                        <PlusIcon size={18} />
                        <span>Crear Curso</span>
                    </button>
                    <a
                        href="/docente/cursos"
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-surface text-heading font-semibold text-sm hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary transition-colors"
                    >
                        <span>Ver Catálogo</span>
                        <ArrowRightIcon size={16} />
                    </a>
                </div>
            </div>

            {/* Listado de Cursos */}
            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[1, 2, 3].map((i) => (
                        <div
                            key={i}
                            className="bg-surface border border-border rounded-2xl p-6 shadow-2xs flex flex-col gap-4 animate-pulse"
                        >
                            <div className="flex justify-between items-center">
                                <div className="h-5 w-20 bg-secondary/70 rounded-md" />
                                <div className="h-4 w-16 bg-secondary/50 rounded-md" />
                            </div>
                            <div className="h-6 w-3/4 bg-secondary/70 rounded" />
                            <div className="h-4 w-full bg-secondary/40 rounded" />
                            <div className="h-10 w-full bg-secondary/60 rounded-xl mt-4" />
                        </div>
                    ))}
                </div>
            ) : courses.length === 0 ? (
                /* Estado Vacío Proactivo */
                <div className="bg-surface border border-dashed border-border rounded-3xl p-10 sm:p-14 text-center shadow-xs flex flex-col items-center justify-center gap-5">
                    <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                        <GraduationCapIcon size={36} />
                    </div>
                    <div className="max-w-md flex flex-col gap-1.5">
                        <h2 className="text-xl font-bold text-heading">
                            No tienes cursos creados para este período
                        </h2>
                        <p className="text-sm text-neutral">
                            Crea tu primera asignatura para habilitar el repositorio de evaluaciones, generar pautas con IA y compartir códigos QR de acceso rápido con tus alumnos.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsCreateOpen(true)}
                        className="mt-2 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-white font-semibold text-sm hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary transition-colors shadow-xs"
                    >
                        <PlusIcon size={18} />
                        <span>Crear mi Primer Curso</span>
                    </button>
                </div>
            ) : (
                <div className="flex flex-col gap-8">
                    {/* Cursos del Período Actual */}
                    <div className="flex flex-col gap-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-lg font-bold text-heading flex items-center gap-2">
                                <span>Cursos del Semestre Actual ({currentPeriod})</span>
                                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-secondary text-neutral tabular-nums">
                                    {currentPeriodCourses.length}
                                </span>
                            </h2>
                        </div>

                        {currentPeriodCourses.length === 0 ? (
                            <div className="bg-secondary/30 border border-border rounded-2xl p-6 text-center text-sm text-neutral">
                                No tienes cursos registrados para el semestre en curso ({currentPeriod}).{' '}
                                <button
                                    type="button"
                                    onClick={() => setIsCreateOpen(true)}
                                    className="text-primary font-semibold hover:underline focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-1 rounded cursor-pointer"
                                >
                                    Crea un nuevo curso
                                </button>{' '}
                                o consulta períodos anteriores abajo.
                            </div>
                        ) : (
                            <>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {currentCoursesPagination.paginatedItems.map((c) => (
                                        <CourseCockpitCard key={c.id} course={c} isCurrentPeriod={true} />
                                    ))}
                                </div>
                                <ListPagination
                                    currentPage={currentCoursesPagination.currentPage}
                                    totalPages={currentCoursesPagination.totalPages}
                                    startIndex={currentCoursesPagination.startIndex}
                                    endIndex={currentCoursesPagination.endIndex}
                                    totalItems={currentCoursesPagination.totalItems}
                                    hasPrevPage={currentCoursesPagination.hasPrevPage}
                                    hasNextPage={currentCoursesPagination.hasNextPage}
                                    onPrevPage={currentCoursesPagination.prevPage}
                                    onNextPage={currentCoursesPagination.nextPage}
                                    label="asignaturas"
                                />
                            </>
                        )}
                    </div>

                    {/* Cursos de Otros Períodos */}
                    {otherPeriodCourses.length > 0 && (
                        <div className="flex flex-col gap-4 pt-4 border-t border-border">
                            <div className="flex items-center justify-between">
                                <h2 className="text-lg font-bold text-heading flex items-center gap-2">
                                    <span>Asignaturas Anteriores o Futuras</span>
                                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-secondary text-neutral tabular-nums">
                                        {otherPeriodCourses.length}
                                    </span>
                                </h2>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {otherPeriodCourses.map((c) => (
                                    <CourseCockpitCard key={c.id} course={c} isCurrentPeriod={false} />
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Modal de Creación */}
            {isCreateOpen && (
                <CreateCourseModal
                    isOpen={isCreateOpen}
                    onClose={() => setIsCreateOpen(false)}
                    onCreated={handleCourseCreated}
                    teacherId={user?.id || ''}
                />
            )}
        </div>
    );
};

interface CourseCockpitCardProps {
    course: Curso;
    isCurrentPeriod: boolean;
}

const CourseCockpitCard: React.FC<CourseCockpitCardProps> = ({ course, isCurrentPeriod }) => {
    return (
        <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs hover:shadow-sm transition-all flex flex-col justify-between gap-4 group">
            <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                    {course.codigo ? (
                        <span className="text-xs font-bold text-primary px-2.5 py-0.5 rounded-md bg-primary/10 tracking-wide">
                            {course.codigo}
                        </span>
                    ) : <span />}
                    <span className="text-xs font-semibold text-neutral flex items-center gap-1 tabular-nums">
                        <CalendarIcon size={13} />
                        {course.periodo}
                    </span>
                </div>

                <a
                    href={`/docente/curso/${course.id}`}
                    className="text-base font-bold text-heading group-hover:text-primary transition-colors line-clamp-1"
                >
                    {course.nombre}
                </a>

                <p className="text-xs text-neutral line-clamp-2 min-h-[32px]">
                    {course.descripcion || 'Sin descripción ingresada.'}
                </p>
            </div>

            <div className="pt-3 border-t border-border/80 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs text-neutral">
                    <FolderIcon size={14} className="text-primary" />
                    <span>
                        <strong className="text-heading font-semibold tabular-nums">
                            {course.evaluaciones_count ?? 0}
                        </strong>{' '}
                        {course.evaluaciones_count === 1 ? 'evaluación' : 'evaluaciones'}
                    </span>
                </div>

                <a
                    href={`/docente/curso/${course.id}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-primary group-hover:translate-x-0.5 transition-transform"
                >
                    <span>Entrar</span>
                    <ArrowRightIcon size={14} />
                </a>
            </div>
        </div>
    );
};
