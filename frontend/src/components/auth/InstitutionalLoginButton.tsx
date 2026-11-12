import React, { useState } from 'react';
import { AuthService } from '@services/AuthService';
import { feedback } from '@core/utils/feedback';
import { RotateCwIcon } from '@components/icons/react/Icons';

export interface InstitutionalLoginButtonProps {
    className?: string;
    text?: string;
}

export const MicrosoftLogo: React.FC<{ size?: number; className?: string }> = ({ size = 20, className = '' }) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 21 21"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`shrink-0 ${className}`}
        aria-hidden="true"
    >
        <path fill="#F25022" d="M1 1h9v9H1z" />
        <path fill="#7FBA00" d="M11 1h9v9h-9z" />
        <path fill="#00A4EF" d="M1 11h9v9H1z" />
        <path fill="#FFB900" d="M11 11h9v9h-9z" />
    </svg>
);

export const InstitutionalLoginButton: React.FC<InstitutionalLoginButtonProps> = ({
    className = '',
    text = 'Acceso institucional UTalca',
}) => {
    const [loading, setLoading] = useState(false);

    const handleLogin = async () => {
        if (loading) return;
        setLoading(true);

        try {
            await AuthService.signInWithMicrosoft();
        } catch (err: any) {
            feedback.error(
                'Error de autenticación',
                err?.message || 'Ocurrió un error al conectar con los servicios de Microsoft.'
            );
            setLoading(false);
        }
    };

    return (
        <button
            type="button"
            onClick={handleLogin}
            disabled={loading}
            aria-busy={loading}
            className={`w-full h-11 flex items-center justify-center gap-3 px-4 bg-surface text-heading font-semibold text-sm rounded-lg border-[1.5px] border-border hover:border-primary/40 hover:bg-tertiary/30 shadow-xs hover:shadow-sm transition-all duration-200 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed select-none ${className}`}
        >
            {loading ? (
                <>
                    <RotateCwIcon size={18} className="animate-spin text-primary shrink-0" />
                    <span>Conectando con Microsoft...</span>
                </>
            ) : (
                <>
                    <MicrosoftLogo size={18} />
                    <span>{text}</span>
                </>
            )}
        </button>
    );
};

export default InstitutionalLoginButton;
