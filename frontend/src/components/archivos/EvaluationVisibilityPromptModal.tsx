import React from 'react';
import { Modal } from '@components/ui/Modal';
import { EyeIcon, EyeOffIcon, AlertCircleIcon } from '@components/icons/react/Icons';

export interface EvaluationVisibilityPromptModalProps {
    isOpen: boolean;
    evalTitle?: string;
    fileName?: string;
    isLoading?: boolean;
    onConfirmPublishBoth: () => void;
    onCancel: () => void;
}

export const EvaluationVisibilityPromptModal: React.FC<EvaluationVisibilityPromptModalProps> = ({
    isOpen,
    evalTitle,
    fileName,
    isLoading = false,
    onConfirmPublishBoth,
    onCancel,
}) => {
    return (
        <Modal
            isOpen={isOpen}
            onClose={onCancel}
            title="Evaluación actualmente Oculta"
            maxWidth="md"
            disableBackdropClick={isLoading}
        >
            <div className="p-6 flex flex-col gap-5">
                {/* Banner informativo ámbar */}
                <div className="bg-warning-bg border border-warning-border rounded-xl p-4 flex items-start gap-3">
                    <div className="p-2 bg-warning/15 text-warning rounded-lg shrink-0">
                        <EyeOffIcon size={20} />
                    </div>
                    <div className="flex flex-col gap-1 text-xs text-warning leading-relaxed">
                        <p className="font-semibold text-heading text-sm">
                            La evaluación {evalTitle ? `"${evalTitle}" ` : ''}se encuentra actualmente en estado{' '}
                            <span className="font-bold">Oculto</span> para los estudiantes.
                        </p>
                        {fileName && (
                            <p className="text-warning/90">
                                Archivo a publicar: <span className="font-semibold">{fileName}</span>
                            </p>
                        )}
                    </div>
                </div>

                {/* Explicación de consistencia */}
                <div className="flex flex-col gap-3 text-sm text-neutral leading-relaxed">
                    <p>
                        Por consistencia, un archivo no puede ser <strong className="text-heading">Visible</strong> si
                        la evaluación que lo contiene permanece oculta (ya que los estudiantes no podrían acceder a él
                        ni verían el repositorio).
                    </p>
                    <div className="flex items-start gap-2 bg-tertiary/60 border border-border/60 rounded-lg p-3 text-xs text-heading">
                        <AlertCircleIcon size={16} className="text-primary shrink-0 mt-0.5" />
                        <span>
                            ¿Deseas cambiar la evaluación a <strong>Visible</strong> ahora mismo para publicar este
                            archivo?
                        </span>
                    </div>
                </div>

                {/* Botones de acción */}
                <div className="flex items-center justify-end gap-3 pt-2 border-t border-border/60">
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={isLoading}
                        className="btn btn-secondary btn-sm cursor-pointer disabled:opacity-50"
                    >
                        Cancelar
                    </button>
                    <button
                        type="button"
                        onClick={onConfirmPublishBoth}
                        disabled={isLoading}
                        className="btn btn-primary btn-sm flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                        <EyeIcon size={16} />
                        <span>{isLoading ? 'Publicando...' : 'Hacer Evaluación Visible y Publicar'}</span>
                    </button>
                </div>
            </div>
        </Modal>
    );
};
