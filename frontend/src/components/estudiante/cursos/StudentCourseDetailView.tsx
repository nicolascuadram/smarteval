import React, { useEffect, useState } from 'react';
import { StudentService, type StudentCourseDetail } from '../../../services/StudentService';
import { useAuth } from '../../../hooks/useAuth';
import {
    CalendarIcon,
    UserRoundIcon,
    MailIcon,
    FolderIcon,
    ArrowRightIcon,
    CircleCheckIcon,
    AlertCircleIcon,
    ShieldCheckIcon,
    FileTextIcon,
} from '../../icons/react/Icons';

interface StudentCourseDetailViewProps {
    courseId: string;
}

export const StudentCourseDetailView: React.FC<StudentCourseDetailViewProps> = ({ courseId }) => {
    const { user, loading: authLoading } = useAuth();
    const [detail, setDetail] = useState<StudentCourseDetail | null>(null);
    const [loading, setLoading] = useState(true);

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

    if (loading) {
        return (
            <div className="flex flex-col gap-5">
                <div className="bg-white border border-border rounded-3xl p-6 shadow-2xs flex flex-col gap-3 animate-pulse">
                    <div className="h-5 w-24 bg-gray-200 rounded" />
                    <div className="h-7 w-3/4 bg-gray-200 rounded" />
                    <div className="h-4 w-1/2 bg-gray-100 rounded" />
                </div>
                <div className="flex flex-col gap-3">
                    <div className="h-5 w-44 bg-gray-200 rounded animate-pulse" />
                    {[1, 2, 3].map((i) => (
                        <div
                            key={i}
                            className="bg-white border border-border rounded-2xl p-4 shadow-2xs flex justify-between items-center animate-pulse"
                        >
                            <div className="flex flex-col gap-2 w-2/3">
                                <div className="h-5 w-3/4 bg-gray-200 rounded" />
                                <div className="h-3 w-1/3 bg-gray-100 rounded" />
                            </div>
                            <div className="h-8 w-24 bg-gray-200 rounded-xl" />
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (!detail) {
        return (
            <div className="bg-white border border-border rounded-3xl p-8 text-center flex flex-col items-center justify-center gap-3">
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

    const { curso, isAyudante, evaluaciones } = detail;
    const docente = curso.docente;

    return (
        <div className="flex flex-col gap-6">
            {/* Banner de Modo Ayudante si el estudiante tiene asignación */}
            {isAyudante && (
                <div className="bg-[#1e1b4b] border border-indigo-700/80 text-white rounded-2xl p-5 sm:p-6 shadow-md flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 overflow-hidden">
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        <div className="w-10 h-10 rounded-xl bg-indigo-900/90 border border-indigo-700/60 text-indigo-200 flex items-center justify-center shrink-0 mt-0.5">
                            <ShieldCheckIcon size={20} />
                        </div>
                        <div className="flex flex-col min-w-0 flex-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                                Permisos de Equipo Docente
                            </span>
                            <h2 className="text-sm sm:text-base font-bold text-white leading-tight">
                                Eres Ayudante en este curso
                            </h2>
                            <p className="text-xs text-indigo-200/90 mt-1 leading-relaxed">
                                Tienes acceso concedido para colaborar en la administración de evaluaciones, archivos e instrumentos académicos.
                            </p>
                        </div>
                    </div>

                    <a
                        href={`/docente/curso/${curso.id}/evaluaciones`}
                        className="w-full sm:w-auto bg-white hover:bg-white/95 text-indigo-950 active:scale-95 transition-all font-bold text-xs sm:text-sm py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 shadow-xs shrink-0 no-underline"
                    >
                        <FolderIcon size={16} />
                        <span>Ir al Panel de Gestor</span>
                        <ArrowRightIcon size={14} />
                    </a>
                </div>
            )}

            {/* Cabecera Informativa del Curso */}
            <header className="bg-white border border-border rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <span className="bg-secondary/60 text-primary text-xs font-bold px-3 py-1 rounded-xl uppercase tracking-wider">
                            {curso.codigo}
                        </span>
                        {isAyudante && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200">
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
                        <div className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px] font-bold">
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
                <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-heading tracking-tight flex items-center gap-2">
                        <span>Evaluaciones de la Asignatura</span>
                        <span className="text-xs font-semibold text-neutral px-2 py-0.5 bg-tertiary rounded-full">
                            {evaluaciones.length}
                        </span>
                    </h2>
                </div>

                {evaluaciones.length === 0 ? (
                    <div className="bg-white border border-border rounded-2xl p-6 text-center text-xs text-neutral flex flex-col items-center gap-2">
                        <FileTextIcon size={24} className="text-placeholder" />
                        <span>Este curso aún no tiene evaluaciones publicadas.</span>
                    </div>
                ) : (
                    <div className="flex flex-col gap-2.5">
                        {evaluaciones.map((ev) => {
                            const isActiva = ev.estado === 'ACTIVA';
                            const isProgramada = ev.estado === 'PROGRAMADA';
                            const targetUrl = `/e/${ev.slug_url || ev.id}`;

                            return (
                                <article
                                    key={ev.id}
                                    className="bg-white border border-border hover:border-primary/40 rounded-2xl p-4 shadow-2xs hover:shadow-xs transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                                >
                                    <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="text-[10px] font-bold text-neutral uppercase tracking-wider bg-tertiary px-2 py-0.5 rounded">
                                                {ev.tipo || 'EVALUACIÓN'}
                                            </span>

                                            {isActiva ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                    <CircleCheckIcon size={11} className="stroke-[2.5]" />
                                                    Activa
                                                </span>
                                            ) : isProgramada ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                                    <AlertCircleIcon size={11} className="stroke-[2.5]" />
                                                    Programada
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 text-gray-600 border border-gray-200">
                                                    Finalizada
                                                </span>
                                            )}
                                        </div>

                                        <h3 className="text-sm sm:text-base font-bold text-heading group-hover:text-primary transition-colors truncate">
                                            <a href={targetUrl} className="hover:underline focus:outline-none">
                                                {ev.titulo}
                                            </a>
                                        </h3>
                                    </div>

                                    <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-0 border-border/40 shrink-0">
                                        <span className="text-[11px] text-placeholder flex items-center gap-1">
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
                )}
            </section>
        </div>
    );
};
