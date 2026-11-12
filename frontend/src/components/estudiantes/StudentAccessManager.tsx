import React, { useState, useEffect, useMemo } from 'react';
import { StudentAccessService } from '@services/StudentAccessService';
import { GestorService, type UserCoursePermissions } from '@services/GestorService';
import { CourseService } from '@services/CourseService';
import { useAuth } from '@core/hooks/useAuth';
import { usePagination } from '@core/hooks/usePagination';
import { AddStudentsModal } from './AddStudentsModal';
import { ConfirmDialog } from '@components/ui/ConfirmDialog';
import { TableFooter } from '@components/ui';
import { feedback } from '@core/utils/feedback';
import {
    GraduationCapIcon,
    UserPlusIcon,
    TrashIcon,
    MailIcon,
    SearchIcon,
    InfoIcon,
    LockIcon,
    GlobeIcon,
    CheckIcon,
    ClockIcon,
    XIcon,
} from '@components/icons/react/Icons';
import type { ControlAccesoCurso, Curso } from '@core/types/database.types';

interface StudentAccessManagerProps {
    courseId: string;
}

export const StudentAccessManager: React.FC<StudentAccessManagerProps> = ({ courseId }) => {
    const { user, loading: authLoading } = useAuth();
    const [loading, setLoading] = useState(true);
    const [course, setCourse] = useState<Curso | null>(null);
    const [students, setStudents] = useState<ControlAccesoCurso[]>([]);
    const [permissions, setPermissions] = useState<UserCoursePermissions | null>(null);
    const [searchQuery, setSearchQuery] = useState('');

    // Modales y confirmaciones
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [studentToRemove, setStudentToRemove] = useState<ControlAccesoCurso | null>(null);
    const [removing, setRemoving] = useState(false);
    const [isClearAllOpen, setIsClearAllOpen] = useState(false);
    const [clearing, setClearing] = useState(false);

    const loadData = async () => {
        try {
            setLoading(true);
            const [accessList, courseData, userPerms] = await Promise.all([
                StudentAccessService.getAccessListByCourse(courseId),
                CourseService.getCourseById(courseId),
                user ? GestorService.getUserCoursePermissions(courseId, user.id) : null,
            ]);

            setStudents(accessList);
            setCourse(courseData);
            if (userPerms) setPermissions(userPerms);
        } catch (error) {
            console.error('Error al cargar control de acceso de estudiantes:', error);
            feedback.error('Error', 'No se pudo cargar la lista de acceso de estudiantes.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!authLoading) {
            loadData();
        }
    }, [courseId, authLoading, user?.id]);

    const canManage = permissions?.canManageGestores ?? (permissions?.isTitular || permissions?.isCoDocente || false);

    // Filtrar estudiantes por búsqueda
    const filteredStudents = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        if (!query) return students;

        return students.filter((item) => {
            const emailMatch = item.correo_autorizado.toLowerCase().includes(query);
            const nameMatch = item.usuario?.nombre_completo?.toLowerCase().includes(query) ?? false;
            return emailMatch || nameMatch;
        });
    }, [students, searchQuery]);

    const pagination = usePagination(filteredStudents, 10, [searchQuery]);

    // Eliminar estudiante individual
    const handleConfirmRemove = async () => {
        if (!studentToRemove) return;
        setRemoving(true);
        try {
            const success = await StudentAccessService.removeAuthorizedEmail(studentToRemove.id);
            if (success) {
                feedback.success(
                    'Acceso revocado',
                    `Se retiró a "${studentToRemove.correo_autorizado}" de la lista del curso.`
                );
                setStudents((prev) => prev.filter((s) => s.id !== studentToRemove.id));
                setStudentToRemove(null);
            } else {
                feedback.error('Error', 'No se pudo revocar el acceso del estudiante.');
            }
        } catch (error: any) {
            feedback.error('Error', error.message || 'Error al eliminar estudiante.');
        } finally {
            setRemoving(false);
        }
    };

    // Vaciar lista de acceso completa (hacer público el curso)
    const handleConfirmClearAll = async () => {
        setClearing(true);
        try {
            const success = await StudentAccessService.clearAccessList(courseId);
            if (success) {
                feedback.success(
                    'Curso ahora público',
                    'Se eliminaron todas las restricciones. Ahora cualquier estudiante puede ingresar vía QR o enlace.'
                );
                setStudents([]);
                setIsClearAllOpen(false);
            } else {
                feedback.error('Error', 'No se pudo restablecer la lista de acceso.');
            }
        } catch (error: any) {
            feedback.error('Error', error.message || 'Error al vaciar lista.');
        } finally {
            setClearing(false);
        }
    };

    const isRestricted = students.length > 0;
    const registeredCount = students.filter((s) => s.usuario !== null).length;
    const pendingCount = students.length - registeredCount;

    return (
        <div className="flex flex-col gap-6 w-full">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-heading tracking-tight flex items-center gap-2.5">
                        <span>Estudiantes del Curso</span>
                    </h1>
                    <p className="text-sm text-neutral mt-1">
                        Controla quiénes pueden descubrir este curso y rendir sus evaluaciones.
                    </p>
                </div>

                {canManage && (
                    <div className="flex items-center gap-2.5 self-start sm:self-auto">
                        <button
                            onClick={() => setIsAddOpen(true)}
                            className="btn btn-primary flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl shadow-xs cursor-pointer text-sm font-semibold"
                        >
                            <UserPlusIcon size={18} />
                            <span>Autorizar Estudiantes</span>
                        </button>
                    </div>
                )}
            </div>

            {/* Aviso para colaboradores (modo lectura) */}
            {!canManage && !loading && (
                <div className="p-4 rounded-2xl bg-warning-bg border border-warning-border flex items-center gap-3 text-xs text-warning leading-relaxed">
                    <InfoIcon size={18} className="text-warning shrink-0" />
                    <span>
                        <strong>Modo lectura:</strong> Puedes consultar los estudiantes con acceso a este curso. Solo el
                        Docente Titular o co-docentes pueden modificar la lista blanca de estudiantes autorizados.
                    </span>
                </div>
            )}

            {/* Banner de Estado del Curso (Público vs Restringido) */}
            <div
                className={`p-5 rounded-2xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${isRestricted
                        ? 'bg-primary/5 border-primary/20 text-heading'
                        : 'bg-success-bg border-success-border text-heading'
                    }`}
            >
                <div className="flex items-start gap-4">
                    <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${isRestricted
                                ? 'bg-primary/10 text-primary'
                                : 'bg-success/15 text-success'
                            }`}
                    >
                        {isRestricted ? <LockIcon size={22} /> : <GlobeIcon size={22} />}
                    </div>
                    <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2.5 flex-wrap">
                            <h2 className="font-bold text-base">
                                {isRestricted ? 'Curso con Acceso Restringido' : 'Curso de Acceso Público'}
                            </h2>
                            <span
                                className={`px-2.5 py-0.5 rounded-full text-micro font-bold ${isRestricted
                                        ? 'bg-primary/15 text-primary border border-primary/20'
                                        : 'bg-success/15 text-success border border-success-border'
                                    }`}
                            >
                                {isRestricted ? `${students.length} estudiantes autorizados` : 'Sin lista de control'}
                            </span>
                        </div>
                        <p className="text-xs leading-relaxed opacity-90 max-w-2xl">
                            {isRestricted
                                ? 'Solo los estudiantes incluidos en la lista blanca pueden acceder a este curso, visualizar sus evaluaciones y resolverlas. Cualquier otro estudiante verá un bloqueo de acceso.'
                                : 'Cualquier estudiante institucional puede descubrir y registrarse en este curso escaneando el código QR de una evaluación o mediante un enlace directo.'}
                        </p>
                    </div>
                </div>

                {canManage && isRestricted && (
                    <button
                        onClick={() => setIsClearAllOpen(true)}
                        className="btn btn-secondary btn-sm self-start md:self-center text-xs flex items-center gap-1.5 shrink-0 hover:border-error-border hover:text-error"
                        title="Eliminar restricciones y permitir acceso abierto"
                    >
                        <GlobeIcon size={14} />
                        <span>Hacer Público</span>
                    </button>
                )}
            </div>

            {/* Contenido Principal */}
            {loading ? (
                <div className="w-full py-16 flex flex-col items-center justify-center gap-3">
                    <div className="w-8 h-8 border-3 border-primary/20 border-t-primary rounded-full animate-spin" />
                    <span className="text-xs font-semibold text-neutral">Cargando lista de estudiantes...</span>
                </div>
            ) : isRestricted ? (
                <div className="flex flex-col gap-4">
                    {/* Barra de Filtro y Contadores */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface p-3.5 rounded-2xl border border-border/80 shadow-xs">
                        <div className="relative flex-1 max-w-md">
                            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-placeholder">
                                <SearchIcon size={16} />
                            </div>
                            <input
                                type="text"
                                id="search-students"
                                name="search"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Buscar por nombre o correo..."
                                className="input w-full bg-surface pl-9 pr-8 py-2 text-xs rounded-xl border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
                            />
                            {searchQuery && (
                                <button
                                    onClick={() => setSearchQuery('')}
                                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-neutral/60 hover:text-neutral cursor-pointer"
                                >
                                    <XIcon size={14} />
                                </button>
                            )}
                        </div>

                        <div className="flex items-center gap-2 text-xs text-neutral shrink-0">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-success-bg text-success border border-success-border font-semibold tabular-nums">
                                <CheckIcon size={12} />
                                {registeredCount} con cuenta activa
                            </span>
                            {pendingCount > 0 && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-warning-bg text-warning border border-warning-border font-semibold tabular-nums">
                                    <ClockIcon size={12} />
                                    {pendingCount} pre-autorizado{pendingCount === 1 ? '' : 's'}
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Tabla de Estudiantes */}
                    {filteredStudents.length > 0 ? (
                        <div className="bg-surface rounded-2xl border border-border/80 shadow-xs overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                        <tr className="border-b border-border/60 bg-tertiary/40 text-micro font-bold text-neutral uppercase tracking-wider">
                                            <th className="py-3 px-4">Estudiante</th>
                                            <th className="py-3 px-4">Correo Autorizado</th>
                                            <th className="py-3 px-4">Estado de Cuenta</th>
                                            <th className="py-3 px-4">Fecha de Autorización</th>
                                            {canManage && <th className="py-3 px-4 text-right">Acción</th>}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/60">
                                        {pagination.paginatedItems.map((item) => {
                                            const u = item.usuario;
                                            const isRegistered = !!u;
                                            const displayName = u?.nombre_completo || item.correo_autorizado.split('@')[0];
                                            const initial = displayName.charAt(0).toUpperCase();

                                            return (
                                                <tr
                                                    key={item.id}
                                                    className="hover:bg-tertiary/20 transition-colors"
                                                >
                                                    {/* Estudiante info */}
                                                    <td className="py-3.5 px-4">
                                                        <div className="flex items-center gap-3">
                                                            <div
                                                                className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${isRegistered
                                                                        ? 'bg-primary/10 text-primary border border-primary/20'
                                                                        : 'bg-warning-bg text-warning border border-warning-border'
                                                                    }`}
                                                            >
                                                                {initial}
                                                            </div>
                                                            <div className="flex flex-col min-w-0">
                                                                <span className="font-bold text-heading truncate">
                                                                    {u?.nombre_completo || 'Estudiante'}
                                                                </span>
                                                                <span className="text-micro text-neutral truncate">
                                                                    {(u as any)?.matricula ? `Matrícula: ${(u as any).matricula}` : 'Sin matrícula'}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    {/* Correo */}
                                                    <td className="py-3.5 px-4">
                                                        <div className="flex items-center gap-1.5 text-neutral font-mono">
                                                            <MailIcon size={13} className="text-placeholder shrink-0" />
                                                            <span className="truncate">{item.correo_autorizado}</span>
                                                        </div>
                                                    </td>

                                                    {/* Estado */}
                                                    <td className="py-3.5 px-4">
                                                        {isRegistered ? (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-micro font-semibold bg-success-bg text-success border border-success-border">
                                                                <CheckIcon size={11} />
                                                                Registrado
                                                            </span>
                                                        ) : (
                                                            <span
                                                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-micro font-semibold bg-warning-bg text-warning border border-warning-border cursor-help"
                                                                title="El estudiante aún no inicia sesión por primera vez en la plataforma. Se vinculará automáticamente al registrarse."
                                                            >
                                                                <ClockIcon size={11} />
                                                                Pre-autorizado
                                                            </span>
                                                        )}
                                                    </td>

                                                    {/* Fecha */}
                                                    <td className="py-3.5 px-4 text-neutral tabular-nums">
                                                        {new Date(item.created_at).toLocaleDateString('es-CL', {
                                                            day: '2-digit',
                                                            month: 'short',
                                                            year: 'numeric',
                                                        })}
                                                    </td>

                                                    {/* Acción */}
                                                    {canManage && (
                                                        <td className="py-3.5 px-4 text-right">
                                                            <button
                                                                type="button"
                                                                onClick={() => setStudentToRemove(item)}
                                                                className="p-1.5 rounded-lg text-neutral/70 hover:text-error hover:bg-error-bg focus-visible:outline-2 focus-visible:outline-error transition-colors cursor-pointer"
                                                                title="Revocar acceso al estudiante"
                                                                aria-label={`Revocar acceso a ${item.correo_autorizado}`}
                                                            >
                                                                <TrashIcon size={15} />
                                                            </button>
                                                        </td>
                                                    )}
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                            <TableFooter
                                currentPage={pagination.currentPage}
                                totalPages={pagination.totalPages}
                                startIndex={pagination.startIndex}
                                endIndex={pagination.endIndex}
                                totalItems={pagination.totalItems}
                                hasPrevPage={pagination.hasPrevPage}
                                hasNextPage={pagination.hasNextPage}
                                onPrevPage={pagination.prevPage}
                                onNextPage={pagination.nextPage}
                                label="estudiantes"
                            />
                        </div>
                    ) : (
                        <div className="bg-surface border border-dashed border-border rounded-2xl p-10 text-center flex flex-col items-center justify-center gap-2">
                            <SearchIcon size={24} className="text-placeholder" />
                            <p className="text-sm font-semibold text-heading">
                                No se encontraron estudiantes
                            </p>
                            <p className="text-xs text-neutral">
                                Ningún correo coincide con "{searchQuery}".
                            </p>
                        </div>
                    )}
                </div>
            ) : (
                /* Estado cuando el curso es público */
                <div className="bg-surface border border-dashed border-border rounded-2xl p-12 text-center flex flex-col items-center justify-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-success-bg text-success flex items-center justify-center border border-success-border">
                        <GlobeIcon size={28} />
                    </div>
                    <div className="max-w-md flex flex-col gap-1.5">
                        <h3 className="font-bold text-base text-heading">
                            El curso no tiene estudiantes restringidos
                        </h3>
                        <p className="text-xs text-neutral leading-relaxed">
                            Actualmente cualquier estudiante que reciba el enlace o escanee el QR de una evaluación puede acceder al curso.
                        </p>
                    </div>

                    {canManage && (
                        <button
                            onClick={() => setIsAddOpen(true)}
                            className="btn btn-primary btn-sm flex items-center gap-2 px-4 py-2 mt-2"
                        >
                            <UserPlusIcon size={16} />
                            <span>Restringir acceso agregando estudiantes</span>
                        </button>
                    )}
                </div>
            )}

            {/* Modal para Agregar Estudiantes */}
            <AddStudentsModal
                isOpen={isAddOpen}
                onClose={() => setIsAddOpen(false)}
                courseId={courseId}
                onStudentsAdded={loadData}
            />

            {/* Modal de confirmación para eliminar un estudiante */}
            <ConfirmDialog
                isOpen={!!studentToRemove}
                title="Revocar acceso de estudiante"
                message={`¿Estás seguro de que deseas retirar a "${studentToRemove?.correo_autorizado}" de este curso? Ya no podrá acceder a las evaluaciones ni ver los contenidos.`}
                confirmLabel="Revocar Acceso"
                variant="danger"
                isLoading={removing}
                onConfirm={handleConfirmRemove}
                onCancel={() => setStudentToRemove(null)}
            />

            {/* Modal de confirmación para restablecer a público (clear all) */}
            <ConfirmDialog
                isOpen={isClearAllOpen}
                title="Hacer este curso público"
                message="¿Estás seguro de que deseas eliminar todas las restricciones de acceso? El curso volverá a ser público y cualquier estudiante de la institución podrá unirse escaneando el código QR o mediante el enlace de una evaluación."
                confirmLabel="Eliminar Restricciones"
                variant="danger"
                isLoading={clearing}
                onConfirm={handleConfirmClearAll}
                onCancel={() => setIsClearAllOpen(false)}
            />
        </div>
    );
};
