import React, { useState } from 'react';
import { AdminService } from '../../services/AdminService';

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
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            await AdminService.createDocente(nombreCompleto, correo, password);
            setSuccess(true);
            setTimeout(() => {
                onCreated();
                onClose();
                setNombreCompleto('');
                setCorreo('');
                setPassword('');
                setSuccess(false);
            }, 1000);
        } catch (err: any) {
            setError(err.message || 'Error al registrar la cuenta del docente.');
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
                    {success && (
                        <div className="bg-green-50 border border-green-200 text-green-700 text-xs px-3.5 py-2.5 rounded-xl font-medium">
                            ¡Docente registrado exitosamente!
                        </div>
                    )}

                    {error && (
                        <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3.5 py-2.5 rounded-xl">
                            {error}
                        </div>
                    )}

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
                            disabled={loading || success}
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
                            disabled={loading || success}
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
                            disabled={loading || success}
                        />
                    </div>

                    {/* Botones */}
                    <div className="flex justify-end items-center gap-3 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="btn btn-secondary btn-sm"
                            disabled={loading || success}
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            className="btn btn-primary btn-sm"
                            disabled={loading || success}
                        >
                            {loading ? 'Registrando...' : 'Registrar Docente'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
