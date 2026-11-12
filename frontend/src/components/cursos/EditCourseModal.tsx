import React, { useState, useEffect, useMemo } from 'react';
import { CourseService } from '@services/CourseService';
import { feedback } from '@core/utils/feedback';
import type { Curso } from '@core/types/database.types';
import { Trash2Icon } from '@components/icons/react/Icons';
import { Modal, ConfirmDialog } from '@components/ui';
import { getAvailablePeriods } from '@core/utils/period';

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
    const availablePeriods = useMemo(
        () => getAvailablePeriods(new Date(), course?.periodo),
        [course?.periodo]
    );
    const [nombre, setNombre] = useState('');
    const [codigo, setCodigo] = useState('');
    const [periodo, setPeriodo] = useState('');
    const [descripcion, setDescripcion] = useState('');
    const [loading, setLoading] = useState(false);
    const [deleteConfirm, setDeleteConfirm] = useState(false);

    useEffect(() => {
        if (course) {
            setNombre(course.nombre);
            setCodigo(course.codigo || '');
            setPeriodo(course.periodo);
            setDescripcion(course.descripcion || '');
            setDeleteConfirm(false);
        }
    }, [course]);

    const handleUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!course) return;
        setLoading(true);

        try {
            const updated = await CourseService.updateCourse(course.id, {
                nombre,
                codigo: codigo.trim() || null,
                periodo,
                descripcion,
            });

            feedback.success('Curso actualizado', 'La información del curso se guardó correctamente.');
            onUpdated(updated);
            onClose();
        } catch (err: any) {
            feedback.error('Error al actualizar', err.message || 'No se pudieron guardar los cambios del curso.');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!course) return;
        setLoading(true);

        try {
            await CourseService.deleteCourse(course.id);
            feedback.success('Curso eliminado', `El curso "${course.nombre}" ha sido eliminado.`);
            onDeleted(course.id);
            setDeleteConfirm(false);
            onClose();
        } catch (err: any) {
            feedback.error('Error al eliminar curso', err.message || 'No se pudo eliminar el curso.');
        } finally {
            setLoading(false);
        }
    };

    if (!course) return null;

    return (
        <>
            <Modal
                isOpen={isOpen}
                onClose={onClose}
                title="Editar Curso"
                maxWidth="lg"
                disableBackdropClick={loading}
            >

                {/* Formulario */}
                <form onSubmit={handleUpdate} className="p-6 flex flex-col gap-4">

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="edit-nombre" className="text-sm font-semibold text-heading tracking-wider">
                            Nombre del Curso
                            <span className="text-error"> *</span>
                        </label>
                        <input
                            type="text"
                            id="edit-nombre"
                            className="bg-surface border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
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
                                <span className="text-neutral text-xs font-normal ml-1">(Opcional)</span>
                            </label>
                            <input
                                type="text"
                                id="edit-codigo"
                                placeholder="Ej: BIO-101 (opcional)"
                                className="bg-surface border border-border rounded-lg px-3.5 py-2.5 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-primary"
                                value={codigo}
                                onChange={(e) => setCodigo(e.target.value)}
                                disabled={loading}
                            />
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="edit-periodo" className="text-sm font-semibold text-heading tracking-wider">
                                Periodo
                                <span className="text-error"> *</span>
                            </label>
                            <select
                                id="edit-periodo"
                                className="bg-surface border border-border rounded-lg px-3.5 py-2.5 text-sm text-heading focus:outline-none focus:ring-2 focus:ring-primary"
                                value={periodo}
                                onChange={(e) => setPeriodo(e.target.value)}
                                required
                                disabled={loading}
                            >
                                {availablePeriods.map((p) => (
                                    <option key={p} value={p}>
                                        {p}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="edit-descripcion" className="text-sm font-semibold text-heading tracking-wider">
                            Descripción
                        </label>
                        <textarea
                            id="edit-descripcion"
                            rows={3}
                            className="bg-surface border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                            value={descripcion}
                            onChange={(e) => setDescripcion(e.target.value)}
                            disabled={loading}
                        />
                    </div>

                    {/* Botones de acción */}
                    <div className="flex justify-between items-center pt-2">
                        <button
                            type="button"
                            onClick={() => setDeleteConfirm(true)}
                            className="btn btn-danger px-3.5 py-2 text-sm min-h-[40px] flex justify-center items-center gap-1.5"
                            disabled={loading}
                        >
                            <Trash2Icon size={16} />
                            Eliminar
                        </button>
                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={onClose}
                                className="btn btn-secondary px-4 py-2 text-sm min-h-[40px]"
                                disabled={loading}
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                className="btn btn-primary px-4 py-2 text-sm min-h-[40px]"
                                disabled={loading}
                            >
                                {loading ? 'Guardando...' : 'Guardar'}
                            </button>
                        </div>
                    </div>
                </form>
            </Modal>

            <ConfirmDialog
                isOpen={deleteConfirm}
                title="¿Eliminar Curso?"
                message={`¿Estás seguro de que deseas eliminar el curso "${course.nombre}"? Esta acción no se puede deshacer y se eliminarán todas sus evaluaciones asociadas.`}
                confirmText="Sí, eliminar"
                cancelText="Cancelar"
                isDanger
                isLoading={loading}
                onConfirm={handleDelete}
                onCancel={() => setDeleteConfirm(false)}
            />
        </>
    );
};
