import React, { useState } from 'react';
import { AdminService } from '@services/AdminService';
import { feedback } from '@core/utils/feedback';
import { Modal } from '@components/ui';
import { MailIcon } from '@components/icons/react/Icons';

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
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            await AdminService.authorizeDocente(correo, nombreCompleto);
            feedback.success(
                '¡Docente pre-autorizado exitosamente!',
                `El docente con correo ${correo} ya puede autorregistrarse definiendo su propia contraseña o mediante Microsoft.`
            );
            onCreated();
            onClose();
            setNombreCompleto('');
            setCorreo('');
        } catch (err: any) {
            feedback.error('Error al autorizar docente', err.message || 'Error al autorizar el correo del docente.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Autorizar Nuevo Docente"
            subtitle="Agrega el correo institucional a la lista blanca. El docente definirá su propia contraseña al autorregistrarse."
            maxWidth="md"
            disableBackdropClick={loading}
        >
            <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
                <div className="bg-primary/5 border border-primary/20 rounded-xl p-3.5 text-xs text-neutral leading-relaxed">
                    <p className="font-semibold text-heading mb-0.5">Autorregistro institucional</p>
                    <p>
                        No es necesario definir una contraseña temporal. Una vez autorizado, el docente podrá ingresar a la pantalla de inicio de sesión, seleccionar <strong>Crear Cuenta</strong> y elegir su clave personal, o acceder con <strong>Microsoft Entra ID</strong>.
                    </p>
                </div>

                <div className="flex flex-col gap-1.5">
                    <label htmlFor="docente-correo" className="text-sm font-semibold text-heading">
                        Correo Institucional Docente (@utalca.cl)
                        <span className="text-error"> *</span>
                    </label>
                    <div className="relative">
                        <input
                            type="email"
                            id="docente-correo"
                            name="email"
                            autoComplete="email"
                            placeholder="profesor@utalca.cl"
                            className="w-full bg-surface border border-border rounded-lg pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            value={correo}
                            onChange={(e) => setCorreo(e.target.value)}
                            required
                            disabled={loading}
                        />
                        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral pointer-events-none">
                            <MailIcon size={18} />
                        </div>
                    </div>
                    <span className="text-micro text-placeholder">
                        Debe pertenecer obligatoriamente al dominio @utalca.cl
                    </span>
                </div>

                <div className="flex flex-col gap-1.5">
                    <label htmlFor="docente-nombre" className="text-sm font-semibold text-heading">
                        Nombre Completo (Opcional)
                    </label>
                    <input
                        type="text"
                        id="docente-nombre"
                        name="nombreCompleto"
                        autoComplete="name"
                        placeholder="Nombre y apellido del docente (opcional)"
                        className="bg-surface border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        value={nombreCompleto}
                        onChange={(e) => setNombreCompleto(e.target.value)}
                        disabled={loading}
                    />
                    <span className="text-micro text-placeholder">
                        Si se omite, se autocompletará con el nombre configurado por el docente durante su registro.
                    </span>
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
                        {loading ? 'Autorizando...' : 'Autorizar Docente'}
                    </button>
                </div>
            </form>
        </Modal>
    );
};
