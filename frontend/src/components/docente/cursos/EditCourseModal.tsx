import React, { useState, useEffect } from 'react';
import { CourseService } from '../../../services/CourseService';
import type { Curso } from '../../../types/database.types';
import { Trash2Icon } from '../../icons/react/Icons';

interface EditCourseModalProps {
    course: Curso | null;
    isOpen: boolean;
    onClose: () => void;
    onUpdated: (updatedCourse: Curso) => void;
    onDeleted: (courseId: string) => void;
}

export const EditCourseModal: React.FC<EditCourseModalProps> = ({
    course,
    isOpen,
    onClose,
    onUpdated,
    onDeleted,
}) => {
    const [nombre, setNombre] = useState('');
    const [codigo, setCodigo] = useState('');
    const [periodo, setPeriodo] = useState('');
    const [descripcion, setDescripcion] = useState('');
    const [loading, setLoading] = useState(false);
    const [deleteConfirm, setDeleteConfirm] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (course) {
            setNombre(course.nombre);
            setCodigo(course.codigo);
            setPeriodo(course.periodo);
            setDescripcion(course.descripcion || '');
            setDeleteConfirm(false);
            setError(null);
        }
    }, [course]);

    if (!isOpen || !course) return null;

    const handleUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            const updated = await CourseService.updateCourse(course.id, {
                nombre,
                codigo,
                periodo,
                descripcion,
            });

            onUpdated(updated);
            onClose();
        } catch (err: any) {
            setError(err.message || 'Error al actualizar el curso.');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        setError(null);
        setLoading(true);

        try {
            await CourseService.deleteCourse(course.id);
            onDeleted(course.id);
            onClose();
        } catch (err: any) {
            setError(err.message || 'Error al eliminar el curso.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-background rounded-2xl border border-border shadow-xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-150">
                {/* Header */}
                <div className="bg-white flex items-center justify-between px-6 py-4 border-b border-border/60">
                    <h2 className="text-lg font-bold text-heading">Editar Curso</h2>
                </div>

                {/* Formulario */}
                <form onSubmit={handleUpdate} className="p-6 flex flex-col gap-4">
                    {error && (
                        <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3.5 py-2.5 rounded-xl">
                            {error}
                        </div>
                    )}

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="edit-nombre" className="text-sm font-semibold text-heading tracking-wider">
                            Nombre del Curso
                            <span className="text-error"> *</span>
                        </label>
                        <input
                            type="text"
                            id="edit-nombre"
                            className="bg-white border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            value={nombre}
                            onChange={(e) => setNombre(e.target.value)}
                            required
                            disabled={loading}
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="edit-codigo" className="text-sm font-semibold text-heading tracking-wider">
                                Código
                                <span className="text-error"> *</span>
                            </label>
                            <input
                                type="text"
                                id="edit-codigo"
                                className="bg-white border border-border rounded-lg px-3.5 py-2.5 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-primary"
                                value={codigo}
                                onChange={(e) => setCodigo(e.target.value)}
                                required
                                disabled={loading}
                            />
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="edit-periodo" className="text-sm font-semibold text-heading tracking-wider">
                                Periodo
                                <span className="text-error"> *</span>
                            </label>
                            <input
                                type="text"
                                id="edit-periodo"
                                className="bg-white border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                value={periodo}
                                onChange={(e) => setPeriodo(e.target.value)}
                                required
                                disabled={loading}
                            />
                        </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="edit-descripcion" className="text-sm font-semibold text-heading tracking-wider">
                            Descripción
                        </label>
                        <textarea
                            id="edit-descripcion"
                            rows={3}
                            className="bg-white border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                            value={descripcion}
                            onChange={(e) => setDescripcion(e.target.value)}
                            disabled={loading}
                        />
                    </div>

                    {/* Botones de acción */}
                    <div className="flex justify-between items-center pt-2">
                        {deleteConfirm ? (
                            <div className="flex justify-between items-center gap-2 w-full">
                                <span className="text-sm text-red-600 font-semibold">¿Estás seguro de eliminar?</span>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={handleDelete}
                                        className="btn btn-sm px-2.5 py-1.5 bg-red-600 text-white text-xs font-bold rounded-lg hover:bg-red-700 transition-colors cursor-pointer"
                                        disabled={loading}
                                    >
                                        Sí, eliminar
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setDeleteConfirm(false)}
                                        className="btn btn-secondary btn-sm px-2 py-1.5 text-xs text-neutral hover:underline cursor-pointer"
                                        disabled={loading}
                                    >
                                        No
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <>
                                <button
                                    type="button"
                                    onClick={() => setDeleteConfirm(true)}
                                    className="btn btn-sm flex justify-center items-center gap-1 text-red-600 hover:bg-red-50"
                                    disabled={loading}
                                >
                                    <Trash2Icon size={16} />
                                    Eliminar
                                </button>
                                <div className="flex items-center gap-3">
                                    <button
                                        type="button"
                                        onClick={onClose}
                                        className="btn btn-secondary btn-sm"
                                        disabled={loading}
                                    >
                                        Cancelar
                                    </button>
                                    <button
                                        type="submit"
                                        className="btn btn-primary btn-sm"
                                        disabled={loading}
                                    >
                                        {loading ? 'Guardando...' : 'Guardar'}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </form>
            </div>
        </div>
    );
};
