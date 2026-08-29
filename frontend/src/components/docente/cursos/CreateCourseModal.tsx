import React, { useState } from 'react';
import { CourseService } from '../../../services/CourseService';
import { AuthService } from '../../../services/AuthService';
import type { Curso } from '../../../types/database.types';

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
    const [nombre, setNombre] = useState('');
    const [codigo, setCodigo] = useState('');
    const [periodo, setPeriodo] = useState('2024-1');
    const [descripcion, setDescripcion] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            let activeTeacherId = teacherId;

            if (!activeTeacherId) {
                const profile = await AuthService.getUserProfile();
                if (profile) {
                    activeTeacherId = profile.id;
                } else {
                    setError('Debes iniciar sesión con una cuenta institucional (@utalca.cl) para registrar un curso.');
                    setLoading(false);
                    return;
                }
            }

            const course = await CourseService.createCourse({
                nombre,
                codigo,
                periodo,
                descripcion,
                ref_docente: activeTeacherId,
            });

            onCreated(course);
            onClose();
            // Reset form
            setNombre('');
            setCodigo('');
            setDescripcion('');
        } catch (err: any) {
            setError(err.message || 'Error al crear el curso.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-background rounded-2xl border border-border shadow-xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-150">
                {/* Header */}
                <div className="bg-white flex items-center justify-between px-6 py-4 border-b border-border">
                    <h2 className="text-lg font-bold text-heading">Crear Nuevo Curso</h2>
                </div>

                {/* Formulario */}
                <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
                    {!teacherId && (
                        <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs px-3.5 py-2.5 rounded-xl flex items-center justify-between">
                            <span>Inicia sesión con tu cuenta institucional para registrar cursos a tu nombre.</span>
                            <a href="/auth" className="font-bold underline ml-2 shrink-0">Ir a Iniciar Sesión</a>
                        </div>
                    )}

                    {error && (
                        <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3.5 py-2.5 rounded-xl">
                            {error}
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
                            className="bg-white border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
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
                                <span className="text-error"> *</span>
                            </label>
                            <input
                                type="text"
                                id="codigo"
                                placeholder="Ej: BIO-101"
                                className="bg-white border border-border rounded-lg px-3.5 py-2.5 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-primary"
                                value={codigo}
                                onChange={(e) => setCodigo(e.target.value)}
                                required
                                disabled={loading}
                            />
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="periodo" className="text-sm font-semibold text-heading tracking-wider">
                                Periodo / Semestre
                                <span className="text-error"> *</span>
                            </label>
                            <input
                                type="text"
                                id="periodo"
                                placeholder="Ej: 2024-1"
                                className="bg-white border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                value={periodo}
                                onChange={(e) => setPeriodo(e.target.value)}
                                required
                                disabled={loading}
                            />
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
                            className="bg-white border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary resize-none"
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
                            {loading ? 'Creando...' : 'Crear Curso'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
