import React, { useState } from 'react';
import { EvaluationService } from '../../../services/EvaluationService';
import { AuthService } from '../../../services/AuthService';
import { feedback } from '../../../utils/feedback';
import { Modal } from '../../ui';
import { EyeIcon, EyeOffIcon } from '../../icons/react/Icons';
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
    const [estado, setEstado] = useState<EstadoEvaluacion>('OCULTO');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            let activeUserId = userId;
            if (!activeUserId) {
                const profile = await AuthService.getUserProfile();
                if (profile) {
                    activeUserId = profile.id;
                } else {
                    feedback.error('Sesión requerida', 'Debes iniciar sesión con una cuenta institucional para crear evaluaciones.');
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
            });

            feedback.success('¡Evaluación creada con éxito!', `La evaluación "${ev.titulo}" ya está lista.`);
            onCreated(ev);
            onClose();
            setTitulo('');
            setTipo('PRUEBA');
            setEstado('OCULTO');
        } catch (err: any) {
            feedback.error('Error al crear evaluación', err.message || 'No se pudo crear la evaluación.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Crear Evaluación"
            maxWidth="lg"
            disableBackdropClick={loading}
        >

                {/* Formulario */}
                <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
                    {!userId && (
                        <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs px-3.5 py-2.5 rounded-xl flex items-center justify-between">
                            <span>Inicia sesión con tu cuenta para gestionar evaluaciones.</span>
                            <a href="/auth" className="font-bold underline ml-2 shrink-0">Ir a Iniciar Sesión</a>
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
                            <label className="text-sm font-semibold text-heading">
                                Visibilidad Inicial
                                <span className="text-error"> *</span>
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
                                    <span>Oculto</span>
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
                                    <span>Visible</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    {estado === 'OCULTO' ? (
                        <span className="text-[11px] text-placeholder leading-relaxed -mt-1">
                            La evaluación permanecerá oculta para los estudiantes mientras preparas sus archivos.
                        </span>
                    ) : (
                        <span className="text-[11px] text-emerald-700 leading-relaxed font-medium -mt-1">
                            La evaluación será visible de inmediato en el curso y mediante su código QR.
                        </span>
                    )}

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
        </Modal>
    );
};
