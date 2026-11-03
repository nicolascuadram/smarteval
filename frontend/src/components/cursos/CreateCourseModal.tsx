import React, { useState, useMemo } from 'react';
import { CourseService } from '@services/CourseService';
import { AuthService } from '@services/AuthService';
import { feedback } from '@core/utils/feedback';
import { Modal } from '@components/ui';
import { getCurrentPeriod, getAvailablePeriods } from '@core/utils/period';
import type { Curso } from '@core/types/database.types';

interface CreateCourseModalProps {
    isOpen: boolean;
    onClose: () => void;
    onCreated: (newCourse: Curso) => void;
    teacherId: string;
}

export const CreateCourseModal: React.FC<CreateCourseModalProps> = ({
    isOpen,
    onClose,
    onCreated,
    teacherId,
}) => {
    const availablePeriods = useMemo(() => getAvailablePeriods(), []);
    const [nombre, setNombre] = useState('');
    const [codigo, setCodigo] = useState('');
    const [periodo, setPeriodo] = useState(() => getCurrentPeriod());
    const [descripcion, setDescripcion] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            let activeTeacherId = teacherId;

            if (!activeTeacherId) {
                const profile = await AuthService.getUserProfile();
                if (profile) {
                    activeTeacherId = profile.id;
                } else {
                    feedback.error('Sesión requerida', 'Debes iniciar sesión con una cuenta institucional (@utalca.cl) para registrar un curso.');
                    setLoading(false);
                    return;
                }
            }

            const course = await CourseService.createCourse({
                nombre,
                codigo: codigo.trim() || undefined,
                periodo,
                descripcion,
                ref_docente: activeTeacherId,
            });

            feedback.success('¡Curso creado exitosamente!', `El curso "${course.nombre}" ya está disponible en tu panel.`);
            onCreated(course);
            onClose();
            // Reset form
            setNombre('');
            setCodigo('');
            setPeriodo(getCurrentPeriod());
            setDescripcion('');
        } catch (err: any) {
            feedback.error('Error al crear el curso', err.message || 'No se pudo crear el curso.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Crear Nuevo Curso"
            maxWidth="lg"
            disableBackdropClick={loading}
        >

                {/* Formulario */}
                <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
                    {!teacherId && (
                        <div className="bg-warning-bg border border-warning-border text-warning text-xs px-3.5 py-2.5 rounded-xl flex items-center justify-between">
                            <span>Inicia sesión con tu cuenta institucional para registrar cursos a tu nombre.</span>
                            <a href="/auth" className="font-bold underline ml-2 shrink-0">Ir a Iniciar Sesión</a>
                        </div>
                    )}

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="nombre" className="text-sm font-semibold text-heading tracking-wider">
                            Nombre del Curso
                            <span className="text-error"> *</span>
                        </label>
                        <input
                            type="text"
                            id="nombre"
                            placeholder="Ej: Introducción a la Biología"
                            className="bg-surface border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            value={nombre}
                            onChange={(e) => setNombre(e.target.value)}
                            required
                            disabled={loading}
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="codigo" className="text-sm font-semibold text-heading tracking-wider">
                                Código de Asignatura
                                <span className="text-neutral text-xs font-normal ml-1">(Opcional)</span>
                            </label>
                            <input
                                type="text"
                                id="codigo"
                                placeholder="Ej: BIO-101 (opcional)"
                                className="bg-surface border border-border rounded-lg px-3.5 py-2.5 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-primary"
                                value={codigo}
                                onChange={(e) => setCodigo(e.target.value)}
                                disabled={loading}
                            />
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="periodo" className="text-sm font-semibold text-heading tracking-wider">
                                Periodo / Semestre
                                <span className="text-error"> *</span>
                            </label>
                            <select
                                id="periodo"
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
                        <label htmlFor="descripcion" className="text-sm font-semibold text-heading tracking-wider">
                            Descripción
                        </label>
                        <textarea
                            id="descripcion"
                            rows={3}
                            placeholder="Breve descripción del programa o contenidos del curso..."
                            className="bg-surface border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                            value={descripcion}
                            onChange={(e) => setDescripcion(e.target.value)}
                            disabled={loading}
                        />
                    </div>

                    {/* Botones */}
                    <div className="flex justify-end items-center gap-3 pt-2">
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
                            {loading ? 'Creando...' : 'Crear Curso'}
                        </button>
                    </div>
                </form>
        </Modal>
    );
};
