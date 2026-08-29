import React, { useState, useEffect } from 'react';
import { EvaluationService } from '../../../services/EvaluationService';
import type { Evaluacion, TipoEvaluacion, EstadoEvaluacion } from '../../../types/database.types';
import { Trash2Icon } from '../../icons/react/Icons';

interface EditEvalModalProps {
    evaluation: Evaluacion | null;
    isOpen: boolean;
    onClose: () => void;
    onUpdated: (updated: Evaluacion) => void;
    onDeleted: (evalId: string) => void;
}

export const EditEvalModal: React.FC<EditEvalModalProps> = ({
    evaluation,
    isOpen,
    onClose,
    onUpdated,
    onDeleted,
}) => {
    const [titulo, setTitulo] = useState('');
    const [tipo, setTipo] = useState<TipoEvaluacion>('PRUEBA');
    const [estado, setEstado] = useState<EstadoEvaluacion>('PENDIENTE');
    const [slugUrl, setSlugUrl] = useState('');
    const [loading, setLoading] = useState(false);
    const [deleteConfirm, setDeleteConfirm] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (evaluation) {
            setTitulo(evaluation.titulo);
            setTipo(evaluation.tipo);
            setEstado(evaluation.estado);
            setSlugUrl(evaluation.slug_url);
            setDeleteConfirm(false);
            setError(null);
        }
    }, [evaluation]);

    if (!isOpen || !evaluation) return null;

    const handleUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            const updated = await EvaluationService.updateEvaluation(evaluation.id, {
                titulo,
                tipo,
                estado,
                slug_url: slugUrl,
            });

            onUpdated(updated);
            onClose();
        } catch (err: any) {
            setError(err.message || 'Error al actualizar la evaluación.');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        setError(null);
        setLoading(true);

        try {
            await EvaluationService.deleteEvaluation(evaluation.id);
            onDeleted(evaluation.id);
            onClose();
        } catch (err: any) {
            setError(err.message || 'Error al eliminar la evaluación.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-background rounded-2xl border border-border shadow-xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-150">
                {/* Header */}
                <div className="bg-white flex items-center justify-between px-6 py-4 border-b border-border">
                    <h2 className="text-lg font-bold text-heading">Editar Evaluación</h2>
                </div>

                {/* Formulario */}
                <form onSubmit={handleUpdate} className="p-6 flex flex-col gap-4">
                    {error && (
                        <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3.5 py-2.5 rounded-xl">
                            {error}
                        </div>
                    )}

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="edit-eval-titulo" className="text-sm font-semibold text-heading">
                            Título
                            <span className="text-error"> *</span>
                        </label>
                        <input
                            type="text"
                            id="edit-eval-titulo"
                            className="bg-white border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            value={titulo}
                            onChange={(e) => setTitulo(e.target.value)}
                            required
                            disabled={loading}
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="edit-eval-tipo" className="text-sm font-semibold text-heading">
                                Tipo
                                <span className="text-error"> *</span>
                            </label>
                            <select
                                id="edit-eval-tipo"
                                value={tipo}
                                onChange={(e) => setTipo(e.target.value as TipoEvaluacion)}
                                className="bg-white border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                required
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
                            <label htmlFor="edit-eval-estado" className="text-sm font-semibold text-heading">
                                Estado
                            </label>
                            <select
                                id="edit-eval-estado"
                                value={estado}
                                onChange={(e) => setEstado(e.target.value as EstadoEvaluacion)}
                                className="bg-white border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                disabled={loading}
                            >
                                <option value="PENDIENTE">Pendiente</option>
                                <option value="PROGRAMADA">Programada</option>
                                <option value="ACTIVA">Activa</option>
                                <option value="FINALIZADA">Completada</option>
                            </select>
                        </div>
                    </div>

                    {/* Botones */}
                    <div className="flex justify-between items-center pt-2">
                        {deleteConfirm ? (
                            <div className="flex justify-between items-center gap-2 w-full">
                                <span className="text-xs text-red-600 font-semibold">¿Estás seguro de eliminar?</span>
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
