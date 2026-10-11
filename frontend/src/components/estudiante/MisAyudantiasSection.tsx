import React, { useState, useEffect } from 'react';
import { GestorService } from '../../services/GestorService';
import { useAuth } from '../../hooks/useAuth';
import type { Curso } from '../../types/database.types';
import { GraduationCapIcon, ArrowRightIcon, CalendarIcon, UserRoundIcon, FolderIcon } from '../icons/react/Icons';

export const MisAyudantiasSection: React.FC = () => {
    const { user, loading: authLoading } = useAuth();
    const [courses, setCourses] = useState<Curso[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (authLoading || !user) return;

        GestorService.getAyudantiasByStudent(user.id)
            .then((list) => {
                setCourses(list);
            })
            .catch((err) => {
                console.error('Error cargando ayudantías del estudiante:', err);
            })
            .finally(() => {
                setLoading(false);
            });
    }, [authLoading, user]);

    // Si aún carga o no tiene cursos asignados como ayudante, no mostrar la sección
    if (loading || courses.length === 0) {
        return null;
    }

    return (
        <section className="flex flex-col gap-4 pt-2">
            <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-indigo-100 text-indigo-700 rounded-lg">
                        <GraduationCapIcon size={20} />
                    </div>
                    <h2 className="text-xl font-bold text-heading tracking-tight">
                        Tus Cursos de Ayudantía
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {courses.length} {courses.length === 1 ? 'asignatura' : 'asignaturas'}
                    </span>
                </div>
                <p className="text-xs text-neutral">
                    Tienes permisos de gestión como Ayudante en estos cursos. Puedes colaborar en evaluaciones y preparar material académico.
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {courses.map((course) => {
                    const docenteName = course.docente?.nombre_completo || 'Profesor Titular';
                    return (
                        <div
                            key={course.id}
                            className="bg-white border-2 border-indigo-100/80 rounded-2xl p-5 shadow-xs hover:border-indigo-300 transition-all flex flex-col justify-between gap-4"
                        >
                            <div className="flex flex-col gap-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="bg-indigo-50 text-indigo-700 text-xs font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider border border-indigo-200">
                                        {course.codigo}
                                    </span>
                                    <span className="text-[11px] font-semibold text-neutral flex items-center gap-1">
                                        <CalendarIcon size={13} className="text-placeholder" />
                                        <span>Semestre {course.periodo}</span>
                                    </span>
                                </div>

                                <h3 className="text-base font-bold text-heading line-clamp-1 mt-1">
                                    {course.nombre}
                                </h3>

                                <div className="flex items-center gap-1.5 text-xs text-neutral">
                                    <UserRoundIcon size={14} className="text-placeholder" />
                                    <span>Docente Titular: <strong>{docenteName}</strong></span>
                                </div>
                            </div>

                            <a
                                href={`/docente/curso/${course.id}/evaluaciones`}
                                className="btn btn-sm w-full bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center gap-2 rounded-xl no-underline font-semibold shadow-xs transition-colors"
                            >
                                <FolderIcon size={15} />
                                <span>Espacio de Trabajo (Evaluaciones y Archivos)</span>
                                <ArrowRightIcon size={14} />
                            </a>
                        </div>
                    );
                })}
            </div>
        </section>
    );
};
