import React, { useMemo } from 'react';
import { validatePasswordStrength } from '@core/utils/password-validator';
import { CheckIcon } from '@components/icons/react/Icons';

export interface PasswordStrengthMeterProps {
    password: string;
    showRules?: boolean;
    className?: string;
}

export const PasswordStrengthMeter: React.FC<PasswordStrengthMeterProps> = ({
    password,
    showRules = true,
    className = '',
}) => {
    const { rules, passedCount } = useMemo(
        () => validatePasswordStrength(password),
        [password]
    );

    const strengthLabel = useMemo(() => {
        if (passedCount === 5) return 'Excelente';
        if (passedCount >= 3) return 'Aceptable';
        return 'Débil';
    }, [passedCount]);

    const strengthColor = useMemo(() => {
        if (passedCount === 5) return 'text-success';
        if (passedCount >= 3) return 'text-warning';
        return 'text-error';
    }, [passedCount]);

    return (
        <div className={`space-y-2.5 p-4 rounded-xl bg-surface border border-border shadow-xs ${className}`}>
            <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-neutral">Fortaleza de contraseña</span>
                <span className={`font-bold ${strengthColor}`}>
                    {strengthLabel} ({passedCount}/5)
                </span>
            </div>

            {/* Barra de 5 segmentos */}
            <div className="grid grid-cols-5 gap-1.5 h-1.5 w-full">
                {[1, 2, 3, 4, 5].map((level) => {
                    const isFilled = passedCount >= level;
                    let barColor = 'bg-border';
                    if (isFilled) {
                        if (passedCount === 5) barColor = 'bg-success';
                        else if (passedCount >= 3) barColor = 'bg-warning';
                        else barColor = 'bg-error';
                    }
                    return (
                        <div
                            key={level}
                            className={`h-full rounded-full transition-colors duration-300 ${barColor}`}
                        />
                    );
                })}
            </div>

            {/* Rejilla de 5 Políticas de Seguridad */}
            {showRules && (
                <div className="pt-2">
                    <span className="text-micro font-bold text-neutral uppercase tracking-wider block mb-2">
                        Políticas de seguridad obligatorias:
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {rules.map((rule) => (
                            <div
                                key={rule.id}
                                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-micro transition-colors ${
                                    rule.valid
                                        ? 'bg-success-bg/40 border-success-border/60 text-success font-medium'
                                        : 'bg-background border-border text-neutral'
                                }`}
                            >
                                <div
                                    className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 text-white transition-colors ${
                                        rule.valid ? 'bg-success' : 'bg-neutral/30'
                                    }`}
                                >
                                    <CheckIcon size={9} strokeWidth={3} />
                                </div>
                                <span className="truncate">{rule.label}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};
