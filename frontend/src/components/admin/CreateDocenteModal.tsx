import React, { useState } from 'react';
import { AdminService } from '../../services/AdminService';
import { feedback } from '../../utils/feedback';

interface CreateDocenteModalProps {
    isOpen: boolean;
    onClose: () => void;
    onCreated: () => void;
}

export const CreateDocenteModal: React.FC<CreateDocenteModalProps> = ({
    isOpen,
    onClose,
    onCreated,
}) => {
    const [nombreCompleto, setNombreCompleto] = useState('');
    const [correo, setCorreo] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            await AdminService.createDocente(nombreCompleto, correo, password);
            feedback.success('¡Docente registrado exitosamente!', `La cuenta para ${nombreCompleto} ya está lista para ingresar.`);
            onCreated();
            onClose();
            setNombreCompleto('');
            setCorreo('');
            setPassword('');
        } catch (err: any) {
            feedback.error('Error al registrar docente', err.message || 'Error al registrar la cuenta del docente.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-background rounded-2xl border border-border shadow-xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-150">
                {/* Header */}
                <div className="bg-white flex items-center justify-between px-6 py-4 border-b border-border/60">
                    <h2 className="text-lg font-bold text-heading">Registrar Nuevo Docente</h2>
                </div>

                {/* Formulario */}
                <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="docente-nombre" className="text-sm font-semibold text-heading">
                            Nombre Completo
                            <span className="text-error"> *</span>
                        </label>
                        <input
                            type="text"
                            id="docente-nombre"
                            placeholder="Nombre del docente"
                            className="bg-white border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            value={nombreCompleto}
                            onChange={(e) => setNombreCompleto(e.target.value)}
                            required
                            disabled={loading}
                        />
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="docente-correo" className="text-sm font-semibold text-heading">
                            Correo Institucional Docente (@utalca.cl)
                            <span className="text-error"> *</span>
                        </label>
                        <input
                            type="email"
                            id="docente-correo"
                            placeholder="Correo institucional del docente"
                            className="bg-white border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            value={correo}
                            onChange={(e) => setCorreo(e.target.value)}
                            required
                            disabled={loading}
                        />
                        <span className="text-[11px] text-placeholder">
                            Debe terminar obligatoriamente con @utalca.cl
                        </span>
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="docente-pass" className="text-sm font-semibold text-heading">
                            Contraseña Inicial
                            <span className="text-error"> *</span>
                        </label>
                        <input
                            type="password"
                            id="docente-pass"
                            placeholder="••••••••••••"
                            className="bg-white border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            minLength={6}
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
                            {loading ? 'Registrando...' : 'Registrar Docente'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
