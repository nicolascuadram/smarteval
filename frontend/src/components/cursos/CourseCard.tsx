import React from 'react';
import type { Curso } from '@core/types/database.types';
import { CalendarIcon, UserRoundIcon } from '@components/icons/react/Icons';

interface CourseCardProps {
    course: Curso;
    index?: number;
    currentUserId?: string;
    currentUserRole?: string;
    onEdit?: (course: Curso) => void;
}

// Paleta de gradientes institucionales basados en tokens del sistema de diseño
const GRADIENTS = [
    'from-primary to-primary-hover',
    'from-heading to-primary',
    'from-primary-hover to-heading',
    'from-primary via-primary-hover to-heading',
    'from-heading via-body to-primary',
];

export const CourseCard: React.FC<CourseCardProps> = ({
    course,
    index = 0,
    currentUserId,
    currentUserRole,
    onEdit,
}) => {
    const gradient = GRADIENTS[index % GRADIENTS.length];
    const docenteName = course.docente?.nombre_completo || 'Profesor Titular';
    const isTitular = !currentUserId || course.ref_docente === currentUserId || currentUserRole === 'ADMIN';
    const isCollaborator = currentUserId && course.ref_docente !== currentUserId && currentUserRole !== 'ADMIN';

    return (
        <a href={`/docente/curso/${course.id}`}
            className="group bg-surface rounded-2xl border border-border overflow-hidden shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between no-underline text-inherit cursor-pointer">
            <div>
                {/* Banner superior con degradado */}
                <div className={`h-28 w-full bg-gradient-to-r ${gradient} p-4 flex items-start justify-between relative`}>
                    <div className="flex items-center gap-2 flex-wrap">
                        {course.codigo && (
                            <span className="bg-surface/90 backdrop-blur-sm text-heading text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider shadow-xs">
                                {course.codigo}
                            </span>
                        )}
                        {isCollaborator && (
                            <span className="bg-primary/90 text-white text-badge font-bold px-2 py-0.5 rounded-full uppercase tracking-wider shadow-xs">
                                Co-Docente
                            </span>
                        )}
                    </div>

                    {isTitular && onEdit && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                onEdit(course);
                            }}
                            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 group-focus-within:opacity-100 transition-opacity px-2.5 py-1.5 bg-surface/90 hover:bg-surface text-heading rounded-lg shadow-xs text-xs font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-primary min-h-[36px]"
                            title="Editar curso"
                            aria-label={`Editar curso ${course.nombre}`}
                        >
                            Editar
                        </button>
                    )}
                </div>

                {/* Contenido de la tarjeta */}
                <div
                    className="block p-5 no-underline text-inherit"
                >
                    <h3 className="text-lg font-bold text-heading group-hover:text-primary transition-colors line-clamp-1">
                        {course.nombre}
                    </h3>
                    <p className="mt-1.5 text-xs text-body line-clamp-2 leading-relaxed min-h-[2.5rem]">
                        {course.descripcion || 'Sin descripción asignada.'}
                    </p>
                </div>
            </div>

            {/* Separador y Pie con detalles */}
            <div className="px-5 pb-5 pt-0">
                <hr className="border-border/60 mb-3" />
                <div className="flex flex-col gap-1.5 text-xs text-neutral">
                    <div className="flex items-center gap-2">
                        <CalendarIcon size={15} className="text-placeholder shrink-0" />
                        <span className="truncate tabular-nums">Semestre {course.periodo}</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <UserRoundIcon size={15} className="text-placeholder shrink-0" />
                        <span className="truncate">{docenteName}</span>
                    </div>
                </div>
            </div>
        </a>
    );
};
