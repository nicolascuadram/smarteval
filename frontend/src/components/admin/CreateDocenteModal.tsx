import React, { useState } from 'react';
import { AdminService } from '@services/AdminService';
import { feedback } from '@core/utils/feedback';
import { Modal } from '@components/ui';
import { EyeIcon, EyeOffIcon } from '@components/icons/react/Icons';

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
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);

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
            setShowPassword(false);
        } catch (err: any) {
            feedback.error('Error al registrar docente', err.message || 'Error al registrar la cuenta del docente.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Registrar Nuevo Docente"
            maxWidth="md"
            disableBackdropClick={loading}
        >
            <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                    <label htmlFor="docente-nombre" className="text-sm font-semibold text-heading">
                        Nombre Completo
                        <span className="text-error"> *</span>
                    </label>
                    <input
                        type="text"
                        id="docente-nombre"
                        name="nombreCompleto"
                        autoComplete="name"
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
                        name="email"
                        autoComplete="email"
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
                    <div className="relative w-full">
                        <input
                            type={showPassword ? 'text' : 'password'}
                            id="docente-pass"
                            name="password"
                            autoComplete="new-password"
                            placeholder="••••••••••••"
                            className={`w-full bg-white border border-border rounded-lg pl-3.5 pr-11 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary ${!showPassword ? 'secure-password-mask' : ''}`}
                            style={!showPassword ? ({ WebkitTextSecurity: 'disc' } as React.CSSProperties) : undefined}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            minLength={6}
                            disabled={loading}
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral hover:text-heading transition-colors focus:outline-none rounded cursor-pointer"
                            title={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                            aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                            tabIndex={-1}
                        >
                            {showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                        </button>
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
                        {loading ? 'Registrando...' : 'Registrar Docente'}
                    </button>
                </div>
            </form>
        </Modal>
    );
};
