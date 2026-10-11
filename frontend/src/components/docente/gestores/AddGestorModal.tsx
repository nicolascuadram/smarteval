import React, { useState } from 'react';
import { Modal } from '../../ui/Modal';
import { GestorService } from '../../../services/GestorService';
import { feedback } from '../../../utils/feedback';
import { UserPlusIcon, MailIcon, ShieldCheckIcon } from '../../icons/react/Icons';
import type { GestorCurso } from '../../../types/database.types';

interface AddGestorModalProps {
    isOpen: boolean;
    onClose: () => void;
    courseId: string;
    onGestorAdded: (newGestor: GestorCurso) => void;
}

export const AddGestorModal: React.FC<AddGestorModalProps> = ({
    isOpen,
    onClose,
    courseId,
    onGestorAdded,
}) => {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const handleClose = () => {
        if (loading) return;
        setEmail('');
        setErrorMessage(null);
        onClose();
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const cleanEmail = email.trim().toLowerCase();

        if (!cleanEmail) {
            setErrorMessage('Ingresa el correo institucional del colaborador.');
            return;
        }

        if (!GestorService.isInstitutionalEmail(cleanEmail)) {
            setErrorMessage('El correo debe terminar en @utalca.cl o @alumnos.utalca.cl.');
            return;
        }

        setLoading(true);
        setErrorMessage(null);

        try {
            const addedGestor = await GestorService.addGestorByEmail(courseId, cleanEmail);
            const userRoleName = addedGestor.usuario?.rol === 'DOCENTE' ? 'Co-Docente' : 'Ayudante';
            feedback.success(
                'Gestor asignado',
                `"${addedGestor.usuario?.nombre_completo}" fue añadido al curso exitosamente como ${userRoleName}.`
            );
            onGestorAdded(addedGestor);
            handleClose();
        } catch (error: any) {
            const msg = error.message || 'Error al asignar gestor al curso.';
            setErrorMessage(msg);
            feedback.error('No se pudo asignar gestor', msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={handleClose}
            title="Asignar Nuevo Gestor"
            maxWidth="xl"
            disableBackdropClick={loading}
        >
            <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-5">
                <div className="flex flex-col gap-1.5">
                    <p className="text-sm text-neutral">
                        Ingresa el correo institucional de la persona que deseas incorporar al equipo de este curso.
                    </p>
                    <div className="mt-2 p-3.5 bg-blue-50/70 border border-blue-200/60 rounded-xl flex items-start gap-3 text-xs text-blue-900 leading-relaxed">
                        <ShieldCheckIcon size={18} className="text-blue-600 shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                            <strong>Permisos automáticos según su cuenta:</strong>
                            <ul className="list-disc list-inside mt-1 space-y-0.5 text-blue-800">
                                <li>Cuentas <code>@utalca.cl</code> con rol docente se añaden como <strong>Co-Docentes</strong>.</li>
                                <li>Cuentas <code>@alumnos.utalca.cl</code> se añaden como <strong>Ayudantes</strong>.</li>
                            </ul>
                        </div>
                    </div>
                </div>

                <div className="flex flex-col gap-2">
                    <label className="text-xs font-bold text-heading uppercase tracking-wider">
                        Correo Institucional
                    </label>
                    <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-placeholder">
                            <MailIcon size={18} />
                        </div>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => {
                                setEmail(e.target.value);
                                if (errorMessage) setErrorMessage(null);
                            }}
                            placeholder="ej. docente@utalca.cl o alumno@alumnos.utalca.cl"
                            className="input w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
                            disabled={loading}
                            autoFocus
                        />
                    </div>
                    {errorMessage && (
                        <p className="text-xs text-red-600 font-medium mt-1">
                            {errorMessage}
                        </p>
                    )}
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-border/60">
                    <button
                        type="button"
                        onClick={handleClose}
                        className="btn btn-secondary btn-sm"
                        disabled={loading}
                    >
                        Cancelar
                    </button>
                    <button
                        type="submit"
                        className="btn btn-primary btn-sm flex items-center gap-2"
                        disabled={loading || !email.trim()}
                    >
                        {loading ? (
                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                            <UserPlusIcon size={16} />
                        )}
                        <span>{loading ? 'Comprobando...' : 'Asignar Gestor'}</span>
                    </button>
                </div>
            </form>
        </Modal>
    );
};
