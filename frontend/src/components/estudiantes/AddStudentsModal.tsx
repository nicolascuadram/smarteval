import React, { useState, useMemo } from 'react';
import { Modal } from '@components/ui/Modal';
import { StudentAccessService } from '@services/StudentAccessService';
import { feedback } from '@core/utils/feedback';
import { UserPlusIcon, MailIcon, InfoIcon, ShieldCheckIcon, UploadCloudIcon } from '@components/icons/react/Icons';

interface AddStudentsModalProps {
    isOpen: boolean;
    onClose: () => void;
    courseId: string;
    onStudentsAdded: () => void;
}

export const AddStudentsModal: React.FC<AddStudentsModalProps> = ({
    isOpen,
    onClose,
    courseId,
    onStudentsAdded,
}) => {
    const [rawInput, setRawInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    // Parsear correos en tiempo real
    const parsedEmails = useMemo(() => {
        if (!rawInput.trim()) return [];
        // Separar por salto de línea, coma, punto y coma o espacio
        const tokens = rawInput
            .split(/[\r\n,;\s]+/)
            .map((t) => t.trim().toLowerCase())
            .filter((t) => t.length > 0);

        // Deduplicar dentro del input
        return Array.from(new Set(tokens));
    }, [rawInput]);

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const validEmails = useMemo(() => {
        return parsedEmails.filter((email) => emailRegex.test(email));
    }, [parsedEmails]);

    const invalidEmails = useMemo(() => {
        return parsedEmails.filter((email) => !emailRegex.test(email));
    }, [parsedEmails]);

    const handleClose = () => {
        if (loading) return;
        setRawInput('');
        setErrorMessage(null);
        onClose();
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (validEmails.length === 0) {
            setErrorMessage('Ingresa al menos un correo electrónico válido.');
            return;
        }

        setLoading(true);
        setErrorMessage(null);

        try {
            const result = await StudentAccessService.addAuthorizedEmails(courseId, validEmails);

            if (result.added > 0) {
                const msg = result.added === 1
                    ? '1 estudiante autorizado agregado al curso.'
                    : `${result.added} estudiantes agregados exitosamente a la lista blanca.`;
                
                let detail = '';
                if (result.ignored > 0) {
                    detail = ` (${result.ignored} ya se encontraban registrados).`;
                }

                feedback.success('Acceso configurado', msg + detail);
                onStudentsAdded();
                handleClose();
            } else if (result.ignored > 0 && result.added === 0) {
                feedback.info('Sin cambios', 'Todos los correos ingresados ya estaban en la lista de acceso de este curso.');
                handleClose();
            } else if (result.errors.length > 0) {
                setErrorMessage(result.errors.join('. '));
                feedback.error('Error al agregar estudiantes', result.errors[0]);
            } else {
                setErrorMessage('No se pudieron procesar los correos.');
            }
        } catch (error: any) {
            const msg = error.message || 'Error al procesar la lista de estudiantes.';
            setErrorMessage(msg);
            feedback.error('Error', msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={handleClose}
            title="Autorizar Estudiantes al Curso"
            maxWidth="xl"
            disableBackdropClick={loading}
        >
            <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-5">
                <div className="flex flex-col gap-2">
                    <p className="text-sm text-neutral leading-relaxed">
                        Ingresa o pega la lista de correos de los estudiantes que podrán acceder a este curso y sus evaluaciones.
                    </p>
                    <div className="p-3.5 bg-sky-50/70 border border-sky-200/60 rounded-xl flex items-start gap-3 text-xs text-sky-950 leading-relaxed">
                        <InfoIcon size={18} className="text-sky-600 shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                            <strong>Pre-autorización asíncrona:</strong>
                            <p className="mt-0.5 text-sky-900">
                                Los estudiantes no necesitan tener su cuenta creada previamente. En cuanto inicien sesión con su correo institucional, accederán automáticamente a este curso.
                            </p>
                        </div>
                    </div>
                </div>

                <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-heading uppercase tracking-wider flex items-center gap-1.5">
                            <MailIcon size={14} className="text-neutral" />
                            <span>Correos electrónicos</span>
                        </label>
                        {parsedEmails.length > 0 && (
                            <span className="text-xs text-neutral">
                                <strong className="text-primary">{validEmails.length}</strong> detectado{validEmails.length === 1 ? '' : 's'}
                                {invalidEmails.length > 0 && (
                                    <span className="text-red-600 font-semibold ml-1.5">
                                        ({invalidEmails.length} inválido{invalidEmails.length === 1 ? '' : 's'})
                                    </span>
                                )}
                            </span>
                        )}
                    </div>

                    <div className="relative">
                        <textarea
                            value={rawInput}
                            onChange={(e) => {
                                setRawInput(e.target.value);
                                if (errorMessage) setErrorMessage(null);
                            }}
                            placeholder="ejemplo1@alumnos.utalca.cl, ejemplo2@alumnos.utalca.cl&#10;o pega una columna de correos desde Excel..."
                            rows={6}
                            className="input w-full p-3.5 text-sm rounded-xl border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-mono leading-relaxed resize-y"
                            disabled={loading}
                            autoFocus
                        />
                    </div>

                    <p className="text-[11px] text-neutral/80">
                        Separa múltiples correos con saltos de línea, comas o espacios.
                    </p>

                    {invalidEmails.length > 0 && (
                        <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200/70 text-xs text-amber-900">
                            <strong>Formato no reconocido:</strong> {invalidEmails.slice(0, 3).join(', ')}
                            {invalidEmails.length > 3 && ` y ${invalidEmails.length - 3} más.`}
                        </div>
                    )}

                    {errorMessage && (
                        <p className="text-xs text-red-600 font-medium">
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
                        disabled={loading || validEmails.length === 0}
                    >
                        {loading ? (
                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                            <UserPlusIcon size={16} />
                        )}
                        <span>
                            {loading
                                ? 'Guardando...'
                                : validEmails.length > 1
                                ? `Autorizar (${validEmails.length}) Estudiantes`
                                : 'Autorizar Estudiante'}
                        </span>
                    </button>
                </div>
            </form>
        </Modal>
    );
};
