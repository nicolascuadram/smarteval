import React, { useState } from 'react';
import { EvaluationService } from '../../../services/EvaluationService';
import { AuthService } from '../../../services/AuthService';
import type { Evaluacion, TipoEvaluacion, EstadoEvaluacion } from '../../../types/database.types';

interface CreateEvalModalProps {
    courseId: string;
    userId: string;
    isOpen: boolean;
    onClose: () => void;
    onCreated: (newEval: Evaluacion) => void;
}

export const CreateEvalModal: React.FC<CreateEvalModalProps> = ({
    courseId,
    userId,
    isOpen,
    onClose,
    onCreated,
}) => {
    const [titulo, setTitulo] = useState('');
    const [tipo, setTipo] = useState<TipoEvaluacion>('PRUEBA');
    const [estado, setEstado] = useState<EstadoEvaluacion>('PENDIENTE');
    const [slugUrl, setSlugUrl] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            let activeUserId = userId;
            if (!activeUserId) {
                const profile = await AuthService.getUserProfile();
                if (profile) {
                    activeUserId = profile.id;
                } else {
                    setError('Debes iniciar sesión con una cuenta institucional para crear evaluaciones.');
                    setLoading(false);
                    return;
                }
            }

            const ev = await EvaluationService.createEvaluation({
                ref_curso: courseId,
                ref_gestor: activeUserId,
                titulo,
                tipo,
                estado,
                slug_url: slugUrl.trim() || undefined,
            });

            onCreated(ev);
            onClose();
            setTitulo('');
            setSlugUrl('');
            setTipo('PRUEBA');
            setEstado('PENDIENTE');
        } catch (err: any) {
            setError(err.message || 'Error al crear la evaluación.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-background rounded-2xl border border-border shadow-xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-150">
                {/* Header */}
                <div className="bg-white flex items-center justify-between px-6 py-4 border-b border-border">
                    <h2 className="text-lg font-bold text-heading">Crear Evaluación</h2>
                </div>

                {/* Formulario */}
                <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
                    {!userId && (
                        <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs px-3.5 py-2.5 rounded-xl flex items-center justify-between">
                            <span>Inicia sesión con tu cuenta para gestionar evaluaciones.</span>
                            <a href="/auth" className="font-bold underline ml-2 shrink-0">Ir a Iniciar Sesión</a>
                        </div>
                    )}

                    {error && (
                        <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3.5 py-2.5 rounded-xl">
                            {error}
                        </div>
                    )}

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="eval-titulo" className="text-sm font-semibold text-heading">
                            Título de la Evaluación
                            <span className="text-error"> *</span>
                        </label>
                        <input
                            type="text"
                            id="eval-titulo"
                            placeholder="Ej: Prueba 1: Estructura Celular"
                            className="bg-white border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            value={titulo}
                            onChange={(e) => setTitulo(e.target.value)}
                            required
                            disabled={loading}
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="eval-tipo" className="text-sm font-semibold text-heading">
                                Tipo de Actividad
                                <span className="text-error"> *</span>
                            </label>
                            <select
                                id="eval-tipo"
                                value={tipo}
                                onChange={(e) => setTipo(e.target.value as TipoEvaluacion)}
                                className="bg-white border border-border rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                disabled={loading}
                            >
                                <option value="PRUEBA">Prueba</option>
                                <option value="LABORATORIO">Laboratorio</option>
                                <option value="TAREA">Tarea</option>
                                <option value="PROYECTO">Proyecto</option>
                                <option value="QUIZ">Quiz</option>
                                <option value="OTRO">Otro</option>
                            </select>
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="eval-estado" className="text-sm font-semibold text-heading">
                                Estado Inicial
                                <span className="text-error"> *</span>
                            </label>
                            <select
                                id="eval-estado"
                                value={estado}
                                onChange={(e) => setEstado(e.target.value as EstadoEvaluacion)}
                                className="bg-white border border-border rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                disabled={loading}
                            >
                                <option value="PENDIENTE">Pendiente</option>
                                <option value="PROGRAMADA">Programada</option>
                                <option value="ACTIVA">Activa</option>
                                <option value="FINALIZADA">Finalizada</option>
                            </select>
                        </div>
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
                            {loading ? 'Creando...' : 'Crear Evaluación'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
