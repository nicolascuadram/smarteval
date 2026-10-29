import React from 'react';
import { Modal } from './Modal';

export interface ConfirmDialogProps {
    isOpen: boolean;
    title?: string;
    message: React.ReactNode;
    confirmText?: string;
    confirmLabel?: string;
    cancelText?: string;
    isDanger?: boolean;
    variant?: 'danger' | 'warning' | 'info' | string;
    loading?: boolean;
    isLoading?: boolean;
    onConfirm: () => void | Promise<void>;
    onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
    isOpen,
    title = '¿Confirmar acción?',
    message,
    confirmText = 'Confirmar',
    confirmLabel,
    cancelText = 'Cancelar',
    isDanger = false,
    variant,
    loading = false,
    isLoading = false,
    onConfirm,
    onCancel,
}) => {
    const isBusy = loading || isLoading;
    const effectiveConfirmText = confirmLabel || confirmText;
    const effectiveIsDanger = isDanger || variant === 'danger';

    return (
        <Modal
            isOpen={isOpen}
            onClose={onCancel}
            title={title}
            maxWidth="sm"
            disableBackdropClick={isBusy}
        >
            <div className="p-6 flex flex-col gap-5">
                <div className="text-sm text-neutral leading-relaxed">
                    {message}
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                        type="button"
                        onClick={onCancel}
                        className="btn btn-secondary btn-sm"
                        disabled={isBusy}
                    >
                        {cancelText}
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        className={`btn btn-sm flex items-center justify-center gap-2 ${
                            effectiveIsDanger
                                ? 'bg-red-600 hover:bg-red-700 text-white border-red-600'
                                : 'btn-primary'
                        }`}
                        disabled={isBusy}
                    >
                        {isBusy && (
                            <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        )}
                        <span>{isBusy ? 'Procesando...' : effectiveConfirmText}</span>
                    </button>
                </div>
            </div>
        </Modal>
    );
};
