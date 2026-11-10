import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@core/hooks/useAuth';
import { AuthService } from '@services/access/AuthService';
import { feedback } from '@core/utils/feedback';
import {
    MailIcon,
    LockIcon,
    EyeIcon,
    EyeOffIcon,
    CheckIcon,
    CircleCheckIcon,
    ShieldCheckIcon,
    RotateCwIcon,
    ArrowRightIcon,
    AlertCircleIcon,
} from '@components/icons/react/Icons';

interface AdminOnboardingViewProps {
    initialStep?: 1 | 2;
}

export const AdminOnboardingView: React.FC<AdminOnboardingViewProps> = ({ initialStep }) => {
    const { user } = useAuth();
    const [step, setStep] = useState<1 | 2>(() => {
        if (initialStep) return initialStep;
        if (typeof window !== 'undefined') {
            const searchParams = new URLSearchParams(window.location.search);
            const hash = window.location.hash.replace(/^#/, '');
            if (searchParams.get('step') === '2' || hash.includes('type=recovery') || hash.includes('access_token')) {
                return 2;
            }
        }
        return 1;
    });

    // Estado Paso 1
    const [isSendingEmail, setIsSendingEmail] = useState(false);
    const [emailSent, setEmailSent] = useState(false);
    const [countdown, setCountdown] = useState(0);

    // Estado Paso 2
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Detectar si ingresó con enlace de recuperación / confirmación de correo
    useEffect(() => {
        if (typeof window === 'undefined') return;

        const searchParams = new URLSearchParams(window.location.search);
        const hash = window.location.hash.replace(/^#/, '');

        if (searchParams.get('step') === '2' || hash.includes('type=recovery') || hash.includes('access_token')) {
            setStep(2);
        }

        const { data: { subscription } } = AuthService.onAuthStateChange((event) => {
            if (event === 'PASSWORD_RECOVERY') {
                setStep(2);
            }
        });

        return () => {
            subscription.unsubscribe();
        };
    }, []);

    // Temporizador regresivo para reenvío de correo (60 segundos)
    useEffect(() => {
        if (countdown <= 0) return;
        const interval = setInterval(() => {
            setCountdown((current) => current - 1);
        }, 1000);
        return () => clearInterval(interval);
    }, [countdown]);

    // Reglas de seguridad de contraseña
    const passwordRules = useMemo(() => {
        return [
            {
                id: 'length',
                label: 'Mínimo 12 caracteres',
                valid: password.length >= 12,
            },
            {
                id: 'uppercase',
                label: 'Al menos una letra mayúscula (A-Z)',
                valid: /[A-Z]/.test(password),
            },
            {
                id: 'lowercase',
                label: 'Al menos una letra minúscula (a-z)',
                valid: /[a-z]/.test(password),
            },
            {
                id: 'number',
                label: 'Al menos un dígito numérico (0-9)',
                valid: /[0-9]/.test(password),
            },
            {
                id: 'special',
                label: 'Al menos un carácter especial (!@#$%^&*...)',
                valid: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password),
            },
        ];
    }, [password]);

    const passedRulesCount = useMemo(() => {
        return passwordRules.filter((r) => r.valid).length;
    }, [passwordRules]);

    const allRulesPassed = passedRulesCount === 5;
    const passwordsMatch = password.length > 0 && password === confirmPassword;
    const canSubmitStep2 = allRulesPassed && passwordsMatch && !isSubmitting;

    // Manejar envío de correo de verificación (Paso 1)
    const handleSendVerificationEmail = async () => {
        const targetEmail = user?.correo || 'admin@smarteval.cl';
        setIsSendingEmail(true);

        try {
            await AuthService.sendAdminVerificationEmail(targetEmail);
            setEmailSent(true);
            setCountdown(60);
            feedback.success(
                'Correo de verificación enviado',
                `Hemos enviado un enlace seguro a ${targetEmail}. Revisa tu bandeja de entrada.`
            );
        } catch (error: any) {
            console.error('Error al enviar correo de verificación:', error);
            feedback.error(
                'No fue posible despachar el correo',
                error?.message || 'Verifica la configuración del servidor SMTP (Brevo) en tu archivo .env.'
            );
        } finally {
            setIsSendingEmail(false);
        }
    };

    // Manejar actualización de contraseña y finalización del onboarding (Paso 2)
    const handleSubmitNewPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!canSubmitStep2) return;

        setIsSubmitting(true);
        try {
            // 1. Actualizar la contraseña en Supabase Auth
            await AuthService.updatePassword(password);

            // 2. Desactivar el flag requiere_cambio_clave vía RPC segura
            await AuthService.completeAdminOnboarding();

            feedback.success(
                'Configuración completada exitosamente',
                'Tu cuenta de administrador ha sido asegurada. Redirigiendo al panel principal...'
            );

            // 3. Redirigir al dashboard de administración
            setTimeout(() => {
                window.location.replace('/admin/docentes');
            }, 1000);
        } catch (error: any) {
            console.error('Error al completar onboarding de admin:', error);
            feedback.error(
                'Error al actualizar contraseña',
                error?.message || 'Ocurrió un problema inesperado. Por favor intenta nuevamente.'
            );
            setIsSubmitting(false);
        }
    };

    return (
        <div className="w-full max-w-xl mx-auto my-6 sm:my-10 px-4">
            <div className="bg-surface rounded-2xl border border-border shadow-sm p-6 sm:p-8">
                {/* Cabecera Institucional */}
                <div className="text-center mb-8">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-tertiary text-primary border border-secondary mb-3">
                        <ShieldCheckIcon size={14} />
                        Seguridad del Sistema
                    </span>
                    <h1 className="text-2xl sm:text-3xl font-bold text-heading tracking-tight">
                        Configuración Inicial de Administrador
                    </h1>
                    <p className="text-sm text-body mt-2 max-w-md mx-auto">
                        Para salvaguardar la plataforma académica, debes validar tu casilla de correo y establecer una contraseña segura antes de operar.
                    </p>

                    {/* Indicador de Pasos */}
                    <div className="flex items-center justify-center gap-3 mt-6">
                        <div
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                step === 1
                                    ? 'bg-primary text-white'
                                    : 'bg-success-bg text-success border border-success-border'
                            }`}
                        >
                            {step > 1 ? <CheckIcon size={14} /> : <span>1</span>}
                            <span>Validación de Correo</span>
                        </div>
                        <span className="text-neutral/40">→</span>
                        <div
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                step === 2
                                    ? 'bg-primary text-white'
                                    : 'bg-background text-neutral border border-border'
                            }`}
                        >
                            <span>2</span>
                            <span>Nueva Contraseña</span>
                        </div>
                    </div>
                </div>

                {/* PASO 1: Validación de Correo */}
                {step === 1 && (
                    <div className="space-y-6">
                        <div className="bg-background rounded-xl p-4 border border-border flex items-center gap-3.5">
                            <div className="w-10 h-10 rounded-lg bg-tertiary flex items-center justify-center text-primary flex-shrink-0">
                                <MailIcon size={20} />
                            </div>
                            <div className="min-w-0 flex-1">
                                <span className="text-xs font-semibold text-neutral block uppercase tracking-wider">
                                    Casilla de Correo Administrador
                                </span>
                                <span className="text-sm font-bold text-heading truncate block mt-0.5">
                                    {user?.correo || 'admin@smarteval.cl'}
                                </span>
                            </div>
                        </div>

                        <div className="text-xs sm:text-sm text-body leading-relaxed bg-tertiary border border-secondary text-heading rounded-xl p-4">
                            <p className="font-semibold text-primary mb-1">¿Por qué es indispensable este paso?</p>
                            SmartEval requiere validar que tu casilla pueda recibir notificaciones críticas de seguridad y enlaces de restablecimiento futuro antes de habilitar los privilegios de gestión.
                        </div>

                        {emailSent && (
                            <div className="bg-success-bg border border-success-border text-success rounded-xl p-4 flex items-start gap-3 text-xs sm:text-sm">
                                <CircleCheckIcon size={20} className="flex-shrink-0 mt-0.5" />
                                <div>
                                    <p className="font-semibold">Enlace de verificación enviado</p>
                                    <p className="mt-1 text-success/90">
                                        Hemos enviado un mensaje con el enlace de acceso seguro a <strong>{user?.correo || 'tu correo'}</strong>. Ábrelo para continuar con el Paso 2.
                                    </p>
                                </div>
                            </div>
                        )}

                        <div className="space-y-3 pt-2">
                            <button
                                type="button"
                                onClick={handleSendVerificationEmail}
                                disabled={isSendingEmail || countdown > 0}
                                className="w-full inline-flex items-center justify-center gap-2 font-semibold rounded-lg text-base px-5 py-3 bg-primary text-white hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                {isSendingEmail ? (
                                    <>
                                        <RotateCwIcon size={18} className="animate-spin" />
                                        <span>Enviando enlace seguro...</span>
                                    </>
                                ) : countdown > 0 ? (
                                    <span>Reenviar en {countdown}s</span>
                                ) : emailSent ? (
                                    <>
                                        <RotateCwIcon size={18} />
                                        <span>Reenviar Enlace de Verificación</span>
                                    </>
                                ) : (
                                    <>
                                        <MailIcon size={18} />
                                        <span>Enviar Correo de Verificación</span>
                                    </>
                                )}
                            </button>

                            <button
                                type="button"
                                onClick={() => setStep(2)}
                                className="w-full inline-flex items-center justify-center gap-2 font-semibold rounded-lg text-sm px-4 py-2.5 bg-surface text-heading border border-border hover:bg-tertiary transition-colors"
                            >
                                <span>Ya verifiqué mi casilla / Continuar a Contraseña</span>
                                <ArrowRightIcon size={16} />
                            </button>
                        </div>
                    </div>
                )}

                {/* PASO 2: Establecer Contraseña Segura */}
                {step === 2 && (
                    <form onSubmit={handleSubmitNewPassword} className="space-y-5">
                        <div className="bg-tertiary border border-secondary text-primary rounded-xl p-3.5 text-xs sm:text-sm flex items-start gap-2.5">
                            <ShieldCheckIcon size={18} className="flex-shrink-0 mt-0.5" />
                            <span>
                                Ingresa una nueva contraseña robusta para sustituir la clave provisoria generada durante el aprovisionamiento del sistema.
                            </span>
                        </div>

                        {/* Campo Nueva Contraseña */}
                        <div>
                            <label className="block text-xs font-semibold text-heading uppercase tracking-wider mb-1.5">
                                Nueva Contraseña
                            </label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral">
                                    <LockIcon size={18} />
                                </div>
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="••••••••••••"
                                    required
                                    className="w-full pl-10 pr-10 py-2.5 bg-surface text-heading rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm placeholder:text-placeholder"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-neutral hover:text-heading transition-colors"
                                    aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                                >
                                    {showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                                </button>
                            </div>
                        </div>

                        {/* Medidor de Fortaleza */}
                        <div className="space-y-2">
                            <div className="flex justify-between items-center text-xs">
                                <span className="font-semibold text-neutral">Fortaleza de contraseña</span>
                                <span className={`font-bold ${
                                    passedRulesCount === 5
                                        ? 'text-success'
                                        : passedRulesCount >= 3
                                        ? 'text-warning'
                                        : 'text-error'
                                }`}>
                                    {passedRulesCount === 5 ? 'Excelente' : passedRulesCount >= 3 ? 'Aceptable' : 'Débil'} ({passedRulesCount}/5)
                                </span>
                            </div>
                            <div className="grid grid-cols-5 gap-1.5 h-1.5 w-full">
                                {[1, 2, 3, 4, 5].map((level) => {
                                    const isFilled = passedRulesCount >= level;
                                    let barColor = 'bg-border';
                                    if (isFilled) {
                                        if (passedRulesCount === 5) barColor = 'bg-success';
                                        else if (passedRulesCount >= 3) barColor = 'bg-warning';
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
                        </div>

                        {/* Checklist Interactivo de Reglas */}
                        <div className="bg-background rounded-xl p-3.5 border border-border space-y-2 text-xs">
                            <span className="font-semibold text-heading block">Políticas de seguridad obligatorias:</span>
                            <div className="space-y-1.5">
                                {passwordRules.map((rule) => (
                                    <div
                                        key={rule.id}
                                        className={`flex items-center gap-2 transition-colors ${
                                            rule.valid ? 'text-success font-medium' : 'text-neutral'
                                        }`}
                                    >
                                        <div
                                            className={`w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 text-white ${
                                                rule.valid ? 'bg-success' : 'bg-neutral/30'
                                            }`}
                                        >
                                            <CheckIcon size={10} strokeWidth={3} />
                                        </div>
                                        <span>{rule.label}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Campo Confirmar Contraseña */}
                        <div>
                            <label className="block text-xs font-semibold text-heading uppercase tracking-wider mb-1.5">
                                Confirmar Contraseña
                            </label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral">
                                    <LockIcon size={18} />
                                </div>
                                <input
                                    type={showConfirmPassword ? 'text' : 'password'}
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    placeholder="••••••••••••"
                                    required
                                    className="w-full pl-10 pr-10 py-2.5 bg-surface text-heading rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm placeholder:text-placeholder"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-neutral hover:text-heading transition-colors"
                                    aria-label={showConfirmPassword ? 'Ocultar confirmación' : 'Ver confirmación'}
                                >
                                    {showConfirmPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                                </button>
                            </div>
                            {confirmPassword.length > 0 && !passwordsMatch && (
                                <p className="text-xs text-error mt-1 flex items-center gap-1 font-medium">
                                    <AlertCircleIcon size={14} />
                                    Las contraseñas no coinciden.
                                </p>
                            )}
                        </div>

                        {/* Botón de Envío */}
                        <div className="pt-2">
                            <button
                                type="submit"
                                disabled={!canSubmitStep2}
                                className="w-full inline-flex items-center justify-center gap-2 font-semibold rounded-lg text-base px-5 py-3 bg-primary text-white hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                {isSubmitting ? (
                                    <>
                                        <RotateCwIcon size={18} className="animate-spin" />
                                        <span>Asegurando cuenta y actualizando...</span>
                                    </>
                                ) : (
                                    <>
                                        <ShieldCheckIcon size={18} />
                                        <span>Guardar Contraseña y Continuar</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
};
