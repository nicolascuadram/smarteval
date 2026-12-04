import React, { useEffect, useMemo, useState } from 'react';
import { StudentService } from '@services/StudentService';
import { useAuth } from '@core/hooks/useAuth';
import { usePagination } from '@core/hooks/usePagination';
import { ListPagination, SearchInput, FilterSelect } from '@components/ui';
import { comparePeriods } from '@core/utils/period';
import type { StudentCourseItem } from '@core/types/database.types';
import {
    BookOpenIcon,
    CalendarIcon,
    UserRoundIcon,
    ArrowRightIcon,
    ScanQrCodeIcon,
    ShieldCheckIcon,
    FolderIcon,
} from '@components/icons/react/Icons';

export const StudentCoursesView: React.FC = () => {
    const { user, loading: authLoading } = useAuth();
    const [courses, setCourses] = useState<StudentCourseItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [periodoFilter, setPeriodoFilter] = useState('ALL');

    useEffect(() => {
        if (authLoading) return;
        if (!user?.id) {
            setLoading(false);
            return;
        }

        let isMounted = true;
        StudentService.getDiscoveredCourses(user.id, user.correo)
            .then((data) => {
                if (isMounted) setCourses(data);
            })
            .catch((err) => {
                console.error('[StudentCoursesView] Error cargando cursos:', err);
            })
            .finally(() => {
                if (isMounted) setLoading(false);
            });

        return () => {
            isMounted = false;
        };
    }, [authLoading, user?.id]);

    const availablePeriods = useMemo(() => {
        const unique = Array.from(new Set(courses.map((c) => c.periodo).filter(Boolean)));
        return unique.sort((a, b) => comparePeriods(b, a));
    }, [courses]);

    const filteredCourses = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        return courses.filter((c) => {
            const matchesPeriod = periodoFilter === 'ALL' || c.periodo === periodoFilter;
            if (!matchesPeriod) return false;
            if (!query) return true;
            return (
                c.nombre.toLowerCase().includes(query) ||
                (c.codigo && c.codigo.toLowerCase().includes(query)) ||
                c.docente?.nombre_completo?.toLowerCase().includes(query)
            );
        });
    }, [courses, searchQuery, periodoFilter]);

    const pagination = usePagination(filteredCourses, 6, [searchQuery, periodoFilter]);

    if (loading) {
        return (
            <div className="flex flex-col gap-4">
                <div className="h-10 w-full bg-secondary/60 rounded-xl animate-pulse" />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                        <div
                            key={i}
                            className="bg-surface border border-border rounded-2xl p-5 shadow-2xs flex flex-col gap-3 animate-pulse"
                        >
                            <div className="flex justify-between items-center">
                                <div className="h-5 w-20 bg-secondary/60 rounded" />
                                <div className="h-4 w-16 bg-tertiary rounded" />
                            </div>
                            <div className="h-6 w-3/4 bg-secondary/60 rounded" />
                            <div className="h-4 w-1/2 bg-tertiary rounded" />
                            <div className="h-9 w-full bg-secondary/60 rounded-xl mt-2" />
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-5">
            {/* Cabecera */}
            <div className="flex flex-col">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-heading">
                    Mis Cursos
                </h1>
                <p className="text-xs sm:text-sm text-neutral">
                    Asignaturas donde has abierto evaluaciones o participas como ayudante.
                </p>
            </div>

            {/* Barra de Búsqueda y Filtro por Semestre */}
            {courses.length > 0 && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full">
                    <SearchInput
                        id="search-student-courses"
                        value={searchQuery}
                        onChange={setSearchQuery}
                        placeholder="Buscar asignatura, código o docente..."
                        maxWidth="max-w-none"
                    />

                    {availablePeriods.length > 0 && (
                        <FilterSelect
                            id="filter-student-courses-period"
                            value={periodoFilter}
                            onChange={setPeriodoFilter}
                            ariaLabel="Filtrar por semestre o período"
                            icon={<CalendarIcon size={16} />}
                            className="w-full sm:w-64 shrink-0"
                            options={[
                                { value: 'ALL', label: 'Todos los semestres' },
                                ...availablePeriods.map((period) => ({
                                    value: period,
                                    label: `Semestre ${period}`,
                                })),
                            ]}
                        />
                    )}
                </div>
            )}

            {/* Listado o Estado Vacío */}
            {courses.length === 0 ? (
                <div className="bg-surface border border-dashed border-border rounded-2xl p-8 text-center flex flex-col items-center justify-center gap-4 shadow-2xs my-4">
                    <div className="w-16 h-16 rounded-2xl bg-secondary/60 text-primary flex items-center justify-center">
                        <BookOpenIcon size={32} />
                    </div>
                    <div className="max-w-sm flex flex-col gap-1.5">
                        <h2 className="text-lg font-bold text-heading">
                            Aún no tienes asignaturas registradas
                        </h2>
                        <p className="text-xs sm:text-sm text-neutral leading-relaxed">
                            Los cursos se añaden automáticamente cuando escaneas el código QR de una evaluación o cuando un docente te asigna como ayudante.
                        </p>
                    </div>
                    <a
                        href="/escaner"
                        className="btn btn-primary flex items-center gap-2 py-2.5 px-5 rounded-xl text-sm font-semibold shadow-xs"
                    >
                        <ScanQrCodeIcon size={18} />
                        <span>Escanear Código QR</span>
                    </a>
                </div>
            ) : filteredCourses.length === 0 ? (
                <div className="bg-surface border border-border rounded-2xl p-6 text-center flex flex-col items-center justify-center gap-3 shadow-2xs">
                    <p className="text-xs sm:text-sm text-neutral">
                        No se encontraron asignaturas que coincidan con los filtros aplicados.
                    </p>
                    <button
                        type="button"
                        onClick={() => {
                            setSearchQuery('');
                            setPeriodoFilter('ALL');
                        }}
                        className="btn btn-secondary btn-sm text-xs font-semibold rounded-xl"
                    >
                        Limpiar filtros
                    </button>
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {pagination.paginatedItems.map((course) => {
                        const docenteName =
                            course.docente?.nombre_completo || 'Profesor Titular';
                        const isAyudante = !!course.is_ayudante;

                        return (
                            <article
                                key={course.id}
                                className={`bg-surface rounded-2xl p-5 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between gap-4 group ${
                                    isAyudante
                                        ? 'border border-primary/30 hover:border-primary ring-1 ring-primary/10'
                                        : 'border border-border hover:border-primary/40'
                                }`}
                            >
                                <div className="flex flex-col gap-2.5">
                                    {/* Fila Superior: Código, Semestre e Insignia de Ayudante */}
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            {course.codigo && (
                                                <span
                                                    className={`text-xs font-bold px-2.5 py-0.5 rounded-lg uppercase tracking-wider ${
                                                        isAyudante
                                                            ? 'bg-secondary text-primary border border-primary/20'
                                                            : 'bg-secondary/60 text-primary'
                                                    }`}
                                                >
                                                    {course.codigo}
                                                </span>
                                            )}
                                            {isAyudante && (
                                                <span className="inline-flex items-center gap-1 text-micro font-bold text-primary bg-tertiary px-2 py-0.5 rounded-full border border-primary/20">
                                                    <ShieldCheckIcon size={12} />
                                                    Ayudante
                                                </span>
                                            )}
                                        </div>

                                        <span className="text-micro font-medium text-neutral flex items-center gap-1 shrink-0">
                                            <CalendarIcon
                                                size={13}
                                                className="text-placeholder"
                                            />
                                            <span>Sem. {course.periodo}</span>
                                        </span>
                                    </div>

                                    {/* Nombre de la Asignatura */}
                                    <h2 className="text-base font-bold text-heading line-clamp-1 leading-snug">
                                        <a
                                            href={`/estudiante/curso/${course.id}`}
                                            className="hover:text-primary transition-colors focus:outline-none"
                                        >
                                            {course.nombre}
                                        </a>
                                    </h2>

                                    {/* Información del Docente */}
                                    <div className="flex items-center gap-1.5 text-xs text-neutral">
                                        <UserRoundIcon
                                            size={14}
                                            className="text-placeholder shrink-0"
                                        />
                                        <span className="truncate">
                                            Docente:{' '}
                                            <strong className="text-body font-medium">
                                                {docenteName}
                                            </strong>
                                        </span>
                                    </div>
                                </div>

                                {/* Acciones Inferiores */}
                                <div className="flex items-center gap-2 pt-2 border-t border-border/50">
                                    <a
                                        href={`/estudiante/curso/${course.id}`}
                                        className="btn btn-secondary btn-sm flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold no-underline transition-colors"
                                    >
                                        <span>Ver Evaluaciones</span>
                                        <ArrowRightIcon size={14} />
                                    </a>

                                    {isAyudante && (
                                        <a
                                            href={`/docente/curso/${course.id}/evaluaciones`}
                                            className="btn btn-sm btn-primary flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold no-underline shrink-0 shadow-2xs"
                                            title="Ir al panel de gestión docente"
                                        >
                                            <FolderIcon size={14} />
                                            <span>Gestionar</span>
                                        </a>
                                    )}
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
                        label="asignaturas"
                    />
                </>
            )}
        </div>
    );
};
