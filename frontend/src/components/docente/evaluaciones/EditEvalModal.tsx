import React, { useState, useEffect } from 'react';
import { EvaluationService } from '../../../services/EvaluationService';
import { feedback } from '../../../utils/feedback';
import type { Evaluacion, TipoEvaluacion, EstadoEvaluacion } from '../../../types/database.types';
import { Trash2Icon, EyeIcon, EyeOffIcon } from '../../icons/react/Icons';
import { Modal, ConfirmDialog } from '../../ui';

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
    const [estado, setEstado] = useState<EstadoEvaluacion>('OCULTO');
    const [slugUrl, setSlugUrl] = useState('');
    const [loading, setLoading] = useState(false);
    const [deleteConfirm, setDeleteConfirm] = useState(false);

    useEffect(() => {
        if (evaluation) {
            setTitulo(evaluation.titulo);
            setTipo(evaluation.tipo);
            setEstado(evaluation.estado);
            setSlugUrl(evaluation.slug_url);
            setDeleteConfirm(false);
        }
    }, [evaluation]);

    const handleUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!evaluation) return;
        setLoading(true);

        try {
            const updated = await EvaluationService.updateEvaluation(evaluation.id, {
                titulo,
                tipo,
                estado,
                slug_url: slugUrl,
                motivo: 'DOCENTE_MANUAL',
            });

            feedback.success('Evaluación actualizada', 'Los cambios se guardaron correctamente.');
            onUpdated(updated);
            onClose();
        } catch (err: any) {
            feedback.error('Error al actualizar', err.message || 'No se pudo actualizar la evaluación.');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!evaluation) return;
        setLoading(true);

        try {
            await EvaluationService.deleteEvaluation(evaluation.id);
            feedback.success('Evaluación eliminada', `La evaluación "${evaluation.titulo}" ha sido eliminada.`);
            onDeleted(evaluation.id);
            setDeleteConfirm(false);
            onClose();
        } catch (err: any) {
            feedback.error('Error al eliminar evaluación', err.message || 'No se pudo eliminar la evaluación.');
        } finally {
            setLoading(false);
        }
    };

    if (!evaluation) return null;

    return (
        <>
            <Modal
                isOpen={isOpen}
                onClose={onClose}
                title="Editar Evaluación"
                maxWidth="lg"
                disableBackdropClick={loading}
            >

                {/* Formulario */}
                <form onSubmit={handleUpdate} className="p-6 flex flex-col gap-4">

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
                            <label className="text-sm font-semibold text-heading">
                                Visibilidad
                            </label>
                            <div className="grid grid-cols-2 gap-1.5 p-1 bg-tertiary/80 border border-border rounded-xl">
                                <button
                                    type="button"
                                    disabled={loading}
                                    onClick={() => setEstado('OCULTO')}
                                    className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                                        estado === 'OCULTO'
                                            ? 'bg-white text-slate-800 shadow-2xs border border-slate-200 font-bold'
                                            : 'text-neutral hover:text-heading border border-transparent'
                                    }`}
                                >
                                    <EyeOffIcon size={14} />
                                    <span>Oculto (Privado)</span>
                                </button>
                                <button
                                    type="button"
                                    disabled={loading}
                                    onClick={() => setEstado('VISIBLE')}
                                    className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                                        estado === 'VISIBLE'
                                            ? 'bg-emerald-50 text-emerald-700 shadow-2xs border border-emerald-200 font-bold'
                                            : 'text-neutral hover:text-heading border border-transparent'
                                    }`}
                                >
                                    <EyeIcon size={14} />
                                    <span>Visible (Publicado)</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Botones */}
                    <div className="flex justify-between items-center pt-2">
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
                    </div>
                </form>
            </Modal>

            <ConfirmDialog
                isOpen={deleteConfirm}
                title="¿Eliminar Evaluación?"
                message={`¿Estás seguro de que deseas eliminar la evaluación "${evaluation.titulo}"? Esta acción eliminará permanentemente todos sus archivos y hojas asociadas.`}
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
