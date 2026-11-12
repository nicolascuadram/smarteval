import React, { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { XIcon } from '@components/icons/react/Icons';

export interface ModalProps {
    isOpen: boolean;
    onClose: () => void;
    title?: React.ReactNode;
    subtitle?: string;
    maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl';
    disableBackdropClick?: boolean;
    children: React.ReactNode;
    footer?: React.ReactNode;
    className?: string;
}

const maxWidthMap: Record<NonNullable<ModalProps['maxWidth']>, string> = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
    '4xl': 'max-w-4xl',
};

// Pila global de modales activos para gestionar modales anidados y orden de cierre con Escape
const activeModalStack: string[] = [];

export const Modal: React.FC<ModalProps> = ({
    isOpen,
    onClose,
    title,
    subtitle,
    maxWidth = 'md',
    disableBackdropClick = false,
    children,
    footer,
    className = '',
}) => {
    const modalId = useId();
    const titleId = `${modalId}-title`;
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    // Gestión de la pila de modales, bloqueo de scroll y evento Escape
    useEffect(() => {
        if (!isOpen) return;

        activeModalStack.push(modalId);
        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' || e.key === 'Esc' || e.keyCode === 27) {
                // Solo el modal superior de la pila debe responder al Escape
                const topModalId = activeModalStack[activeModalStack.length - 1];
                if (topModalId === modalId) {
                    e.stopPropagation();
                    e.preventDefault();
                    onClose();
                }
            }
        };

        // Escuchar en fase de captura para interceptar antes que inputs o elementos hijos
        document.addEventListener('keydown', handleKeyDown, true);

        return () => {
            const index = activeModalStack.lastIndexOf(modalId);
            if (index !== -1) {
                activeModalStack.splice(index, 1);
            }
            if (activeModalStack.length === 0) {
                document.body.style.overflow = originalOverflow;
            }
            document.removeEventListener('keydown', handleKeyDown, true);
        };
    }, [isOpen, modalId, onClose]);

    if (!isOpen || !mounted) return null;

    const stackIndex = Math.max(0, activeModalStack.indexOf(modalId));
    const zIndex = 50 + stackIndex * 10;
    const sizeClass = maxWidthMap[maxWidth] || 'max-w-md';

    const modalContent = (
        <div
            className="fixed inset-0 flex items-center justify-center p-4 overflow-y-auto"
            style={{ zIndex }}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            onClick={(e) => {
                // Si el clic ocurre en el padding exterior del contenedor flex
                if (!disableBackdropClick && e.target === e.currentTarget) {
                    e.stopPropagation();
                    onClose();
                }
            }}
        >
            {/* Capa de fondo oscura explícita (Backdrop) */}
            <div
                className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity animate-in fade-in duration-150 cursor-pointer"
                style={{ zIndex: zIndex }}
                onClick={(e) => {
                    e.stopPropagation();
                    if (!disableBackdropClick) {
                        onClose();
                    }
                }}
                aria-hidden="true"
            />

            {/* Tarjeta del Modal centrada y con z-index superior al backdrop */}
            <div
                className={`relative bg-surface rounded-2xl border border-border shadow-2xl w-full ${sizeClass} overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col max-h-[90vh] my-auto ${className}`}
                style={{ zIndex: zIndex + 1 }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header del Modal */}
                {title && (
                    <div className="bg-surface flex items-center justify-between px-6 py-4 border-b border-border/60 shrink-0">
                        <div className="min-w-0 pr-4">
                            <div id={titleId} className="text-lg font-bold text-heading tracking-tight">
                                {title}
                            </div>
                            {subtitle && (
                                <p className="text-xs text-neutral mt-0.5 leading-relaxed">
                                    {subtitle}
                                </p>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            className="w-9 h-9 flex items-center justify-center -mr-1.5 rounded-xl text-placeholder hover:text-heading hover:bg-tertiary focus-visible:outline-2 focus-visible:outline-primary transition-colors cursor-pointer shrink-0"
                            title="Cerrar modal"
                            aria-label="Cerrar modal"
                        >
                            <XIcon size={18} />
                        </button>
                    </div>
                )}

                {/* Contenido scrolleable */}
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                    {children}
                </div>

                {/* Footer opcional */}
                {footer && (
                    <div className="bg-surface px-6 py-3.5 border-t border-border/60 flex items-center justify-end gap-3 shrink-0">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );

    return createPortal(modalContent, document.body);
};
