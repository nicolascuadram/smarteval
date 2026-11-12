import React, { useState, useEffect } from 'react';
import { CourseService } from '@services/CourseService';
import { useAuth } from '@core/hooks/useAuth';
import { usePagination } from '@core/hooks/usePagination';
import type { Curso } from '@core/types/database.types';
import { CourseCard } from './CourseCard';
import { CreateCourseModal } from './CreateCourseModal';
import { EditCourseModal } from './EditCourseModal';
import { ListFilterIcon, PlusIcon, LayoutGridIcon } from '@components/icons/react/Icons';
import { SearchInput, ListPagination } from '@components/ui';

export const CoursesList: React.FC = () => {
    const { user, loading: authLoading } = useAuth();
    const [courses, setCourses] = useState<Curso[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [selectedPeriod, setSelectedPeriod] = useState<string>('ALL');
    const [showFilterMenu, setShowFilterMenu] = useState(false);

    // Modales
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [editingCourse, setEditingCourse] = useState<Curso | null>(null);

    const loadData = async (teacherId?: string) => {
        try {
            setLoading(true);
            const list = await CourseService.getCoursesByTeacher(teacherId);
            setCourses(list);
        } catch (error) {
            console.error('Error cargando cursos:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!authLoading) {
            loadData(user?.id);
        }
    }, [authLoading, user?.id]);

    // Periodos disponibles para filtrar
    const periods = Array.from(new Set(courses.map((c) => c.periodo)));

    // Filtrar cursos por búsqueda y periodo
    const filteredCourses = courses.filter((c) => {
        const matchesSearch =
            c.nombre.toLowerCase().includes(search.toLowerCase()) ||
            (c.codigo && c.codigo.toLowerCase().includes(search.toLowerCase())) ||
            (c.descripcion && c.descripcion.toLowerCase().includes(search.toLowerCase()));

        const matchesPeriod = selectedPeriod === 'ALL' || c.periodo === selectedPeriod;

        return matchesSearch && matchesPeriod;
    });

    const pagination = usePagination(filteredCourses, 6, [search, selectedPeriod]);

    const handleCourseCreated = (newCourse: Curso) => {
        setCourses((prev) => [newCourse, ...prev]);
    };

    const handleCourseUpdated = (updated: Curso) => {
        setCourses((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    };

    const handleCourseDeleted = (deletedId: string) => {
        setCourses((prev) => prev.filter((c) => c.id !== deletedId));
    };

    return (
        <div className="flex flex-col gap-6">
            {/* Header de la sección */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-heading tracking-tight">Cursos</h1>
                    <p className="text-sm text-neutral mt-1">Crea y gestiona tus cursos académicos.</p>
                </div>

                <button
                    onClick={() => setIsCreateOpen(true)}
                    className="btn btn-primary flex items-center justify-center gap-2 self-start sm:self-auto px-5 py-2.5 rounded-xl shadow-xs"
                >
                    <PlusIcon size={18} />
                    <span>Crear Nuevo Curso</span>
                </button>
            </div>

            {/* Barra de Búsqueda y Filtro */}
            <div className="flex justify-between items-center gap-3">
                <SearchInput
                    value={search}
                    onChange={setSearch}
                    placeholder="Buscar cursos..."
                    maxWidth="max-w-md"
                />

                <div className="relative">
                    <button
                        onClick={() => setShowFilterMenu(!showFilterMenu)}
                        className={`btn-filter ${selectedPeriod !== 'ALL' ? 'text-primary' : 'text-heading'
                            }`}
                    >
                        <ListFilterIcon size={16} />
                        <span>Filtrar</span>
                    </button>

                    {showFilterMenu && (
                        <div className="absolute right-0 mt-2 w-48 bg-surface border border-border rounded-xl shadow-lg p-2 z-30 animate-in fade-in duration-100">
                            <p className="text-micro font-bold uppercase tracking-wider text-placeholder px-3 py-1">
                                Filtrar por Semestre
                            </p>
                            <button
                                onClick={() => {
                                    setSelectedPeriod('ALL');
                                    setShowFilterMenu(false);
                                }}
                                className={`w-full text-left px-3 py-1.5 text-xs rounded-lg font-medium cursor-pointer ${selectedPeriod === 'ALL' ? 'bg-primary/10 text-primary font-bold' : 'text-neutral hover:bg-tertiary'
                                    }`}
                            >
                                Todos los periodos
                            </button>
                            {periods.map((p) => (
                                <button
                                    key={p}
                                    onClick={() => {
                                        setSelectedPeriod(p);
                                        setShowFilterMenu(false);
                                    }}
                                    className={`w-full text-left px-3 py-1.5 text-xs rounded-lg font-medium cursor-pointer ${selectedPeriod === p ? 'bg-primary/10 text-primary font-bold' : 'text-neutral hover:bg-tertiary'
                                        }`}
                                >
                                    Semestre {p}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Grid de Cursos */}
            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 animate-pulse">
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="bg-surface rounded-2xl border border-border h-64 p-5 flex flex-col justify-between">
                            <div className="bg-neutral/10 h-24 rounded-xl mb-4" />
                            <div className="h-4 bg-neutral/10 rounded w-3/4 mb-2" />
                            <div className="h-3 bg-neutral/10 rounded w-1/2" />
                        </div>
                    ))}
                </div>
            ) : filteredCourses.length > 0 ? (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                        {pagination.paginatedItems.map((course, index) => (
                            <CourseCard
                                key={course.id}
                                course={course}
                                index={(pagination.currentPage - 1) * pagination.pageSize + index}
                                currentUserId={user?.id}
                                currentUserRole={user?.rol}
                                onEdit={(c) => setEditingCourse(c)}
                            />
                        ))}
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
            ) : (
                <div className="bg-surface rounded-2xl border border-dashed border-border p-12 text-center flex flex-col items-center justify-center">
                    <div className="p-3 bg-tertiary rounded-full text-neutral mb-3">
                        <LayoutGridIcon size={32} />
                    </div>
                    <h3 className="text-base font-bold text-heading">No se encontraron cursos</h3>
                    <p className="text-xs text-placeholder mt-1 max-w-sm">
                        {search || selectedPeriod !== 'ALL' ? (
                            'No hay asignaturas que coincidan con los filtros aplicados.'
                        ) : (
                            <>
                                Aún no has creado ningún curso.{' '}
                                <button
                                    type="button"
                                    onClick={() => setIsCreateOpen(true)}
                                    className="text-primary font-semibold hover:underline focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-1 rounded cursor-pointer"
                                >
                                    Crea tu primer curso
                                </button>{' '}
                                para comenzar.
                            </>
                        )}
                    </p>
                </div>
            )}

            {/* Modales */}
            <CreateCourseModal
                isOpen={isCreateOpen}
                onClose={() => setIsCreateOpen(false)}
                onCreated={handleCourseCreated}
                teacherId={user?.id || ''}
            />

            <EditCourseModal
                course={editingCourse}
                isOpen={!!editingCourse}
                onClose={() => setEditingCourse(null)}
                onUpdated={handleCourseUpdated}
                onDeleted={handleCourseDeleted}
            />
        </div>
    );
};
