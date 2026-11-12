import React from 'react';
import { XIcon, CheckIcon } from '@components/icons/react/Icons';

interface UnsavedChangesModalProps {
    isOpen: boolean;
    isSaving?: boolean;
    onSaveAndLeave: () => void;
    onDiscardAndLeave: () => void;
    onCancel: () => void;
}

export const UnsavedChangesModal: React.FC<UnsavedChangesModalProps> = ({
    isOpen,
    isSaving = false,
    onSaveAndLeave,
    onDiscardAndLeave,
    onCancel,
}) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-150 select-none">
            <div className="bg-surface rounded-2xl max-w-md w-full p-6 shadow-2xl border border-border space-y-5 animate-in zoom-in-95 duration-150">
                {/* Cabecera del modal */}
                <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-warning-bg text-warning flex items-center justify-center shrink-0">
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-heading">Cambios sin guardar</h3>
                            <p className="text-xs text-neutral mt-0.5">¿Qué deseas hacer antes de salir de la edición?</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={isSaving}
                        className="p-1.5 text-placeholder hover:text-heading hover:bg-tertiary rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                        title="Cerrar"
                    >
                        <XIcon size={18} />
                    </button>
                </div>

                {/* Explicación amigable */}
                <p className="text-xs text-body leading-relaxed bg-tertiary/40 border border-border/60 rounded-xl p-3">
                    Has realizado modificaciones en la plantilla que aún no se han compilado ni guardado en la base de datos oficial del curso.
                </p>

                {/* Botones de acción verticalizados */}
                <div className="flex flex-col gap-2 pt-1">
                    {/* Botón 1: Guardar y Salir */}
                    <button
                        type="button"
                        onClick={onSaveAndLeave}
                        disabled={isSaving}
                        className="btn btn-primary w-full py-2.5 justify-center text-xs font-bold shadow-xs cursor-pointer disabled:opacity-60"
                    >
                        {isSaving ? (
                            <>
                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                <span>Compilando y guardando...</span>
                            </>
                        ) : (
                            <>
                                <CheckIcon size={16} />
                                <span>Guardar cambios y salir</span>
                            </>
                        )}
                    </button>

                    {/* Botón 2: Descartar y Salir */}
                    <button
                        type="button"
                        onClick={onDiscardAndLeave}
                        disabled={isSaving}
                        className="w-full py-2 px-4 rounded-xl border border-error-border text-error hover:bg-error-bg hover:border-error text-xs font-semibold transition-colors cursor-pointer text-center disabled:opacity-50"
                    >
                        Descartar cambios no guardados
                    </button>

                    {/* Botón 3: Cancelar / Seguir editando */}
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={isSaving}
                        className="w-full py-1.5 text-xs text-neutral hover:text-heading transition-colors cursor-pointer text-center font-medium mt-1"
                    >
                        Seguir editando la plantilla
                    </button>
                </div>
            </div>
        </div>
    );
};
