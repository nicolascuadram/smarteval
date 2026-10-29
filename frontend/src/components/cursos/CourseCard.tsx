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

// Paleta de gradientes atractivos estilo moderno para las cabeceras de los cursos
const GRADIENTS = [
    'from-[#3B82F6] to-[#60A5FA]', // Blue gradient (BIO-101)
    'from-[#D97706] via-[#B45309] to-[#3B4265]', // Sunset/Orange-Dark gradient (CHEM-202)
    'from-[#C7D2FE] via-[#93C5FD] to-[#BFDBFE]', // Soft blue/slate gradient (PHY-301)
    'from-[#10B981] to-[#3B82F6]', // Emerald to blue
    'from-[#8B5CF6] to-[#EC4899]', // Purple to pink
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
        <a href={`/docente/curso/${course.id}/evaluaciones`}
            className="group bg-white rounded-2xl border border-border overflow-hidden shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between no-underline text-inherit cursor-pointer">
            <div>
                {/* Banner superior con degradado */}
                <div className={`h-28 w-full bg-gradient-to-r ${gradient} p-4 flex items-start justify-between relative`}>
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="bg-white/90 backdrop-blur-sm text-heading text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider shadow-xs">
                            {course.codigo}
                        </span>
                        {isCollaborator && (
                            <span className="bg-blue-600/90 text-white text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider shadow-xs">
                                Co-Docente
                            </span>
                        )}
                    </div>

                    {isTitular && onEdit && (
                        <button
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                onEdit(course);
                            }}
                            className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 bg-white/80 hover:bg-white text-heading rounded-lg shadow-xs text-xs font-medium cursor-pointer"
                            title="Editar curso"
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
                        <span className="truncate">Semestre {course.periodo}</span>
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
