import React, { useEffect, useMemo, useState } from 'react';
import { StudentService, type StudentCourseDetail } from '@services/StudentService';
import { useAuth } from '@core/hooks/useAuth';
import { usePagination } from '@core/hooks/usePagination';
import { ListPagination } from '@components/ui';
import type { TipoEvaluacion } from '@core/types/database.types';
import { formatTipoEvaluacion } from '@core/utils/formatters';
import {
    CalendarIcon,
    UserRoundIcon,
    MailIcon,
    FolderIcon,
    ArrowRightIcon,
    CircleCheckIcon,
    ShieldCheckIcon,
    FileTextIcon,
    SearchIcon,
    XIcon,
    ListFilterIcon,
} from '@components/icons/react/Icons';

const EVALUATION_TYPES: TipoEvaluacion[] = [
    'PRUEBA',
    'LABORATORIO',
    'TAREA',
    'PROYECTO',
    'QUIZ',
    'OTRO',
];

interface StudentCourseDetailViewProps {
    courseId: string;
}

export const StudentCourseDetailView: React.FC<StudentCourseDetailViewProps> = ({ courseId }) => {
    const { user, loading: authLoading } = useAuth();
    const [detail, setDetail] = useState<StudentCourseDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [tipoFilter, setTipoFilter] = useState<'ALL' | TipoEvaluacion>('ALL');

    useEffect(() => {
        if (authLoading) return;
        if (!courseId) {
            setLoading(false);
            return;
        }

        let isMounted = true;
        StudentService.getCourseDetail(courseId, user?.id || '', user?.correo)
            .then((data) => {
                if (isMounted) setDetail(data);
            })
            .catch((err) => {
                console.error('[StudentCourseDetailView] Error cargando detalle:', err);
            })
            .finally(() => {
                if (isMounted) setLoading(false);
            });

        return () => {
            isMounted = false;
        };
    }, [authLoading, courseId, user?.id]);

    const visibleEvaluaciones = useMemo(
        () => detail?.evaluaciones?.filter((ev) => ev.estado === 'VISIBLE') || [],
        [detail?.evaluaciones]
    );

    const filteredEvaluaciones = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        return visibleEvaluaciones.filter((ev) => {
            const matchesTipo = tipoFilter === 'ALL' || ev.tipo === tipoFilter;
            if (!matchesTipo) return false;
            if (!query) return true;
            return ev.titulo.toLowerCase().includes(query);
        });
    }, [visibleEvaluaciones, searchQuery, tipoFilter]);

    const pagination = usePagination(filteredEvaluaciones, 5, [courseId, searchQuery, tipoFilter]);

    if (loading) {
        return (
            <div className="flex flex-col gap-5">
                <div className="bg-surface border border-border rounded-3xl p-6 shadow-2xs flex flex-col gap-3 animate-pulse">
                    <div className="h-5 w-24 bg-secondary/60 rounded" />
                    <div className="h-7 w-3/4 bg-secondary/60 rounded" />
                    <div className="h-4 w-1/2 bg-tertiary rounded" />
                </div>
                <div className="flex flex-col gap-3">
                    <div className="h-5 w-44 bg-secondary/60 rounded animate-pulse" />
                    {[1, 2, 3].map((i) => (
                        <div
                            key={i}
                            className="bg-surface border border-border rounded-2xl p-4 shadow-2xs flex justify-between items-center animate-pulse"
                        >
                            <div className="flex flex-col gap-2 w-2/3">
                                <div className="h-5 w-3/4 bg-secondary/60 rounded" />
                                <div className="h-3 w-1/3 bg-tertiary rounded" />
                            </div>
                            <div className="h-8 w-24 bg-secondary/60 rounded-xl" />
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (!detail) {
        return (
            <div className="bg-surface border border-border rounded-3xl p-8 text-center flex flex-col items-center justify-center gap-3">
                <h2 className="text-lg font-bold text-heading">
                    Curso no encontrado
                </h2>
                <p className="text-xs text-neutral">
                    No fue posible cargar la información de esta asignatura.
                </p>
                <a href="/estudiante/cursos" className="btn btn-primary btn-sm mt-2">
                    Volver a mis cursos
                </a>
            </div>
        );
    }

    const { curso, isAyudante } = detail;
    const docente = curso.docente;

    return (
        <div className="flex flex-col gap-6">
            {/* Banner de Modo Ayudante si el estudiante tiene asignación */}
            {isAyudante && (
                <div className="bg-tertiary border border-primary/25 text-heading rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 overflow-hidden">
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0 mt-0.5">
                            <ShieldCheckIcon size={20} />
                        </div>
                        <div className="flex flex-col min-w-0 flex-1">
                            <span className="text-badge font-bold uppercase tracking-wider text-primary">
                                Permisos de Equipo Docente
                            </span>
                            <h2 className="text-sm sm:text-base font-bold text-heading leading-tight">
                                Eres Ayudante en este curso
                            </h2>
                            <p className="text-xs text-body mt-1 leading-relaxed">
                                Tienes acceso concedido para colaborar en la administración de evaluaciones, archivos e instrumentos académicos.
                            </p>
                        </div>
                    </div>

                    <a
                        href={`/docente/curso/${curso.id}/evaluaciones`}
                        className="btn btn-primary w-full sm:w-auto font-bold text-xs sm:text-sm py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 shrink-0 no-underline shadow-2xs"
                    >
                        <FolderIcon size={16} />
                        <span>Ir al Panel de Gestor</span>
                        <ArrowRightIcon size={14} />
                    </a>
                </div>
            )}

            {/* Cabecera Informativa del Curso */}
            <header className="bg-surface border border-border rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        {curso.codigo && (
                            <span className="bg-secondary/60 text-primary text-xs font-bold px-3 py-1 rounded-xl uppercase tracking-wider">
                                {curso.codigo}
                            </span>
                        )}
                        {isAyudante && (
                            <span className="inline-flex items-center gap-1 text-micro font-bold text-primary bg-tertiary px-2.5 py-0.5 rounded-full border border-primary/20">
                                <ShieldCheckIcon size={12} />
                                Ayudante
                            </span>
                        )}
                    </div>

                    <span className="text-xs font-semibold text-neutral flex items-center gap-1.5 bg-tertiary/60 px-3 py-1 rounded-xl">
                        <CalendarIcon size={14} className="text-placeholder" />
                        <span>Periodo: Semestre {curso.periodo}</span>
                    </span>
                </div>

                <div className="flex flex-col gap-1">
                    <h1 className="text-xl sm:text-2xl font-black text-heading tracking-tight leading-tight">
                        {curso.nombre}
                    </h1>
                    {curso.descripcion && (
                        <p className="text-xs sm:text-sm text-neutral leading-relaxed">
                            {curso.descripcion}
                        </p>
                    )}
                </div>

                {/* Ficha del Docente Titular */}
                <div className="flex flex-wrap items-center gap-y-2 gap-x-6 pt-3 border-t border-border/50 text-xs text-neutral">
                    <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-badge font-bold">
                            <UserRoundIcon size={13} />
                        </div>
                        <span>
                            Docente Titular:{' '}
                            <strong className="text-heading font-medium">
                                {docente?.nombre_completo || 'No asignado'}
                            </strong>
                        </span>
                    </div>

                    {docente?.correo && (
                        <div className="flex items-center gap-1.5 text-neutral hover:text-heading">
                            <MailIcon size={13} className="text-placeholder" />
                            <a
                                href={`mailto:${docente.correo}`}
                                className="underline hover:text-primary transition-colors"
                            >
                                {docente.correo}
                            </a>
                        </div>
                    )}
                </div>
            </header>

            {/* Listado de Evaluaciones */}
            <section className="flex flex-col gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h2 className="text-base font-bold text-heading tracking-tight flex items-center gap-2">
                        <span>Evaluaciones de la Asignatura</span>
                        <span className="text-xs font-semibold text-neutral px-2 py-0.5 bg-tertiary rounded-full">
                            {visibleEvaluaciones.length}
                        </span>
                    </h2>

                    {visibleEvaluaciones.length > 0 && (
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
                            <div className="relative w-full sm:w-56">
                                <input
                                    type="text"
                                    id="search-course-evaluations"
                                    name="search"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Buscar evaluación..."
                                    className="w-full min-h-[40px] bg-surface border border-border rounded-xl pl-9 pr-8 py-2 text-xs sm:text-sm text-heading placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary shadow-2xs"
                                />
                                <SearchIcon
                                    size={16}
                                    className="absolute left-3 top-1/2 -translate-y-1/2 text-placeholder"
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchQuery('')}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-placeholder hover:text-heading"
                                        aria-label="Limpiar búsqueda"
                                    >
                                        <XIcon size={14} />
                                    </button>
                                )}
                            </div>

                            <div className="relative w-full sm:w-44">
                                <ListFilterIcon
                                    size={15}
                                    className="absolute left-3 top-1/2 -translate-y-1/2 text-placeholder pointer-events-none"
                                />
                                <select
                                    id="filter-course-evaluations-type"
                                    value={tipoFilter}
                                    onChange={(e) => setTipoFilter(e.target.value as 'ALL' | TipoEvaluacion)}
                                    aria-label="Filtrar por tipo de evaluación"
                                    className="w-full min-h-[40px] bg-surface border border-border rounded-xl pl-9 pr-3 py-2 text-xs sm:text-sm text-heading focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary shadow-2xs cursor-pointer"
                                >
                                    <option value="ALL">Todos los tipos</option>
                                    {EVALUATION_TYPES.map((tipo) => (
                                        <option key={tipo} value={tipo}>
                                            {formatTipoEvaluacion(tipo)}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    )}
                </div>

                {visibleEvaluaciones.length === 0 ? (
                    <div className="bg-surface border border-border rounded-2xl p-6 text-center text-xs text-neutral flex flex-col items-center gap-2">
                        <FileTextIcon size={24} className="text-placeholder" />
                        <span>Este curso aún no tiene evaluaciones publicadas.</span>
                    </div>
                ) : filteredEvaluaciones.length === 0 ? (
                    <div className="bg-surface border border-border rounded-2xl p-6 text-center flex flex-col items-center justify-center gap-3 shadow-2xs">
                        <p className="text-xs sm:text-sm text-neutral">
                            No se encontraron evaluaciones que coincidan con los filtros aplicados.
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery('');
                                setTipoFilter('ALL');
                            }}
                            className="btn btn-secondary btn-sm text-xs font-semibold rounded-xl"
                        >
                            Limpiar filtros
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="flex flex-col gap-2.5">
                            {pagination.paginatedItems.map((ev) => {
                                const targetUrl = `/e/${ev.slug_url || ev.id}`;

                                return (
                                    <article
                                        key={ev.id}
                                        className="bg-surface border border-border hover:border-primary/40 rounded-2xl p-4 shadow-2xs hover:shadow-xs transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                                    >
                                        <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="text-badge font-bold text-neutral uppercase tracking-wider bg-tertiary px-2 py-0.5 rounded">
                                                    {ev.tipo || 'EVALUACIÓN'}
                                                </span>

                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-badge font-bold bg-success-bg text-success border border-success-border">
                                                    <CircleCheckIcon size={11} className="stroke-[2.5]" />
                                                    Disponible
                                                </span>
                                            </div>

                                            <h3 className="text-sm sm:text-base font-bold text-heading group-hover:text-primary transition-colors truncate">
                                                <a href={targetUrl} className="hover:underline focus:outline-none">
                                                    {ev.titulo}
                                                </a>
                                            </h3>
                                        </div>

                                        <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-0 border-border/40 shrink-0">
                                            <span className="text-micro text-placeholder flex items-center gap-1">
                                                <FileTextIcon size={13} />
                                                <span>
                                                    {(ev as any).archivos_count ?? 0} archivo(s)
                                                </span>
                                            </span>

                                            <a
                                                href={targetUrl}
                                                className="btn btn-sm btn-primary py-1.5 px-3.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold no-underline active:scale-95 transition-transform shadow-2xs"
                                            >
                                                <span>Ver Material</span>
                                                <ArrowRightIcon size={13} />
                                            </a>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                        <ListPagination
                            currentPage={pagination.currentPage}
                            totalPages={pagination.totalPages}
                            startIndex={pagination.startIndex}
                            endIndex={pagination.endIndex}
                            totalItems={pagination.totalItems}
                            hasPrevPage={pagination.hasPrevPage}
                            hasNextPage={pagination.hasNextPage}
                            onPrevPage={pagination.prevPage}
                            onNextPage={pagination.nextPage}
                            label="evaluaciones"
                        />
                    </>
                )}
            </section>
        </div>
    );
};
