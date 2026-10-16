import React, { useState, useEffect } from 'react';
import { GestorService, type CourseTeam, type UserCoursePermissions } from '../../../services/GestorService';
import { useAuth } from '../../../hooks/useAuth';
import { AddGestorModal } from './AddGestorModal';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { feedback } from '../../../utils/feedback';
import {
    UsersIcon,
    UserPlusIcon,
    UserCheckIcon,
    GraduationCapIcon,
    TrashIcon,
    MailIcon,
    InfoIcon,
    ShieldAlertIcon,
    ShieldCheckIcon,
} from '../../icons/react/Icons';
import type { GestorCurso } from '../../../types/database.types';

interface GestoresManagerProps {
    courseId: string;
}

export const GestoresManager: React.FC<GestoresManagerProps> = ({ courseId }) => {
    const { user, loading: authLoading } = useAuth();
    const [loading, setLoading] = useState(true);
    const [team, setTeam] = useState<CourseTeam>({
        titular: null,
        coDocentes: [],
        ayudantes: [],
        curso: null,
    });
    const [permissions, setPermissions] = useState<UserCoursePermissions | null>(null);

    // Modales
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [gestorToRemove, setGestorToRemove] = useState<GestorCurso | null>(null);
    const [removing, setRemoving] = useState(false);

    const loadData = async () => {
        try {
            setLoading(true);
            const [teamData, userPerms] = await Promise.all([
                GestorService.getGestoresByCourse(courseId),
                user ? GestorService.getUserCoursePermissions(courseId, user.id) : null,
            ]);

            setTeam(teamData);
            if (userPerms) setPermissions(userPerms);
        } catch (error) {
            console.error('Error al cargar equipo del curso:', error);
            feedback.error('Error', 'No se pudo cargar la información del equipo docente.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!authLoading) {
            loadData();
        }
    }, [courseId, authLoading, user?.id]);

    const handleGestorAdded = (newGestor: GestorCurso) => {
        if (newGestor.usuario?.rol === 'DOCENTE') {
            setTeam((prev) => ({
                ...prev,
                coDocentes: [...prev.coDocentes, newGestor],
            }));
        } else {
            setTeam((prev) => ({
                ...prev,
                ayudantes: [...prev.ayudantes, newGestor],
            }));
        }
    };

    const handleConfirmRemove = async () => {
        if (!gestorToRemove) return;
        setRemoving(true);
        try {
            await GestorService.removeGestor(gestorToRemove.id);
            const name = gestorToRemove.usuario?.nombre_completo || 'Colaborador';
            feedback.success('Acceso revocado', `Se revocaron los permisos de "${name}" para este curso.`);

            setTeam((prev) => ({
                ...prev,
                coDocentes: prev.coDocentes.filter((g) => g.id !== gestorToRemove.id),
                ayudantes: prev.ayudantes.filter((g) => g.id !== gestorToRemove.id),
            }));
            setGestorToRemove(null);
        } catch (error: any) {
            feedback.error('Error al revocar acceso', error.message || 'No se pudo remover al gestor.');
        } finally {
            setRemoving(false);
        }
    };

    const canManage = permissions?.canManageGestores ?? false;

    return (
        <div className="flex flex-col gap-8 w-full">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-heading tracking-tight">
                        Gestores del Curso
                    </h1>
                    <p className="text-sm text-neutral mt-1">
                        Administra el equipo docente y ayudantes con acceso a las evaluaciones y archivos de este curso.
                    </p>
                </div>

                {canManage && (
                    <button
                        onClick={() => setIsAddOpen(true)}
                        className="btn btn-primary flex items-center justify-center gap-2 self-start sm:self-auto px-5 py-2.5 rounded-xl shadow-xs cursor-pointer"
                    >
                        <UserPlusIcon size={18} />
                        <span>Agregar Gestor</span>
                    </button>
                )}
            </div>

            {/* Aviso para colaboradores (modo lectura) */}
            {!canManage && !loading && (
                <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/60 flex items-center gap-3 text-xs text-amber-900 leading-relaxed">
                    <InfoIcon size={18} className="text-amber-600 shrink-0" />
                    <span>
                        <strong>Modo lectura:</strong> Puedes consultar quiénes integran el equipo del curso. Solo el
                        Docente Titular puede invitar a nuevos gestores o revocar accesos.
                    </span>
                </div>
            )}

            {/* Contenido Principal */}
            {loading ? (
                <div className="w-full py-16 flex flex-col items-center justify-center gap-3">
                    <div className="w-8 h-8 border-3 border-primary/20 border-t-primary rounded-full animate-spin" />
                    <span className="text-xs font-semibold text-neutral">Cargando equipo del curso...</span>
                </div>
            ) : (
                <div className="flex flex-col gap-8">
                    {/* 1. DOCENTE TITULAR */}
                    <div className="flex flex-col gap-3">
                        <h2 className="text-sm font-bold uppercase tracking-wider text-neutral flex items-center gap-2">
                            <span>Docente Titular y Propietario</span>
                        </h2>

                        {team.titular ? (
                            <div className="bg-white border border-border/80 rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-center gap-4 min-w-0">
                                    <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center text-lg font-bold shrink-0">
                                        {team.titular.nombre_completo.charAt(0).toUpperCase()}
                                    </div>
                                    <div className="flex flex-col min-w-0">
                                        <div className="flex items-center gap-2.5 flex-wrap">
                                            <span className="font-bold text-base text-heading">
                                                {team.titular.nombre_completo}
                                            </span>
                                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-primary/10 text-primary border border-primary/20">
                                                Docente Titular
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-1.5 text-xs text-neutral mt-1 truncate">
                                            <MailIcon size={14} className="text-placeholder shrink-0" />
                                            <span className="truncate">{team.titular.correo}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 self-start sm:self-auto text-xs px-3.5 py-2 rounded-xl bg-tertiary text-neutral font-medium shrink-0">
                                    <ShieldCheckIcon size={16} className="text-primary shrink-0" />
                                    <span>Control administrativo pleno</span>
                                </div>
                            </div>
                        ) : (
                            <div className="p-4 bg-white border border-border rounded-xl text-xs text-neutral">
                                No se pudo identificar al titular del curso.
                            </div>
                        )}
                    </div>

                    {/* 2. CO-DOCENTES */}
                    <div className="flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                            <h2 className="text-sm font-bold uppercase tracking-wider text-neutral flex items-center gap-2">
                                <span>Co-Docentes</span>
                                <span className="px-2 py-0.5 rounded-full text-xs bg-secondary text-primary font-bold">
                                    {team.coDocentes.length}
                                </span>
                            </h2>
                        </div>

                        {team.coDocentes.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {team.coDocentes.map((gestor) => {
                                    const u = gestor.usuario;
                                    return (
                                        <div
                                            key={gestor.id}
                                            className="bg-white border border-border rounded-2xl p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3 hover:border-border/80 transition-colors"
                                        >
                                            <div className="flex items-center gap-3.5 min-w-0">
                                                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-sm shrink-0 border border-blue-100">
                                                    {u?.nombre_completo?.charAt(0).toUpperCase() || 'D'}
                                                </div>
                                                <div className="flex flex-col min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-bold text-sm text-heading truncate">
                                                            {u?.nombre_completo || 'Docente'}
                                                        </span>
                                                        <span className="px-2 py-0.2 rounded-md text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 shrink-0">
                                                            Co-Docente
                                                        </span>
                                                    </div>
                                                    <span className="text-xs text-neutral truncate mt-0.5">
                                                        {u?.correo}
                                                    </span>
                                                </div>
                                            </div>

                                            {canManage && (
                                                <button
                                                    onClick={() => setGestorToRemove(gestor)}
                                                    className="p-2 rounded-xl text-neutral/70 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
                                                    title="Revocar acceso al co-docente"
                                                >
                                                    <TrashIcon size={16} />
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="bg-white border border-dashed border-border rounded-2xl p-8 text-center text-xs text-neutral flex flex-col items-center justify-center gap-2">
                                <UsersIcon size={24} className="text-placeholder/60" />
                                <span>No hay co-docentes asignados en este curso.</span>
                            </div>
                        )}
                    </div>

                    {/* 3. AYUDANTES */}
                    <div className="flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                            <h2 className="text-sm font-bold uppercase tracking-wider text-neutral flex items-center gap-2">
                                <span>Ayudantes (Estudiantes)</span>
                                <span className="px-2 py-0.5 rounded-full text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold">
                                    {team.ayudantes.length}
                                </span>
                            </h2>
                        </div>

                        {team.ayudantes.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {team.ayudantes.map((gestor) => {
                                    const u = gestor.usuario;
                                    return (
                                        <div
                                            key={gestor.id}
                                            className="bg-white border border-border rounded-2xl p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3 hover:border-border/80 transition-colors"
                                        >
                                            <div className="flex items-center gap-3.5 min-w-0">
                                                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-sm shrink-0 border border-indigo-100">
                                                    {u?.nombre_completo?.charAt(0).toUpperCase() || 'A'}
                                                </div>
                                                <div className="flex flex-col min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-bold text-sm text-heading truncate">
                                                            {u?.nombre_completo || 'Estudiante'}
                                                        </span>
                                                        <span className="px-2 py-0.2 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
                                                            Ayudante
                                                        </span>
                                                    </div>
                                                    <span className="text-xs text-neutral truncate mt-0.5">
                                                        {u?.correo}
                                                    </span>
                                                </div>
                                            </div>

                                            {canManage && (
                                                <button
                                                    onClick={() => setGestorToRemove(gestor)}
                                                    className="p-2 rounded-xl text-neutral/70 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
                                                    title="Revocar permisos de ayudante"
                                                >
                                                    <TrashIcon size={16} />
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="bg-white border border-dashed border-border rounded-2xl p-8 text-center text-xs text-neutral flex flex-col items-center justify-center gap-2">
                                <GraduationCapIcon size={24} className="text-placeholder/60" />
                                <span>No hay ayudantes asignados en este curso.</span>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Modal para Agregar Gestor */}
            <AddGestorModal
                isOpen={isAddOpen}
                onClose={() => setIsAddOpen(false)}
                courseId={courseId}
                onGestorAdded={handleGestorAdded}
            />

            {/* Modal de Confirmación para Revocar Acceso */}
            <ConfirmDialog
                isOpen={!!gestorToRemove}
                title="¿Revocar acceso al curso?"
                message={
                    <span>
                        ¿Estás seguro de que deseas retirar los permisos de gestión a{' '}
                        <strong>{gestorToRemove?.usuario?.nombre_completo || 'este colaborador'}</strong>?
                        <br />
                        <span className="text-xs text-placeholder mt-1 block">
                            Ya no podrá visualizar ni gestionar evaluaciones o archivos de este curso.
                        </span>
                    </span>
                }
                confirmText="Revocar Acceso"
                cancelText="Cancelar"
                isDanger={true}
                isLoading={removing}
                onConfirm={handleConfirmRemove}
                onCancel={() => setGestorToRemove(null)}
            />
        </div>
    );
};
