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
    ArrowLeftIcon,
    AlertCircleIcon,
    LogOutIcon,
} from '@components/icons/react/Icons';

interface AdminOnboardingViewProps {
    initialStep?: 1 | 2;
}

export const AdminOnboardingView: React.FC<AdminOnboardingViewProps> = ({ initialStep }) => {
    const { user, signOut } = useAuth();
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

    // Cerrar sesión
    const handleSignOut = async () => {
        try {
            if (signOut) {
                await signOut();
            } else {
                await AuthService.signOut();
            }
        } finally {
            window.location.replace('/auth');
        }
    };

    return (
        <div className="w-full flex-1 flex flex-col lg:grid lg:grid-cols-12 min-h-screen bg-background">
            {/* PANEL LATERAL DE CONTEXTO Y GOBERNANZA (Izquierda) */}
            <aside className="lg:col-span-5 xl:col-span-4 bg-surface border-b lg:border-b-0 lg:border-r border-border p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
                <div className="space-y-6 sm:space-y-8">
                    {/* Identidad Institucional */}
                    <div>
                        <div className="flex items-center gap-2.5 mb-4">
                            <div className="w-9 h-9 rounded-xl bg-primary text-white flex items-center justify-center font-bold shadow-xs">
                                <ShieldCheckIcon size={20} />
                            </div>
                            <div>
                                <span className="text-micro font-bold uppercase tracking-wider text-primary block">
                                    SmartEval • Universidad de Talca
                                </span>
                                <span className="text-micro text-neutral font-semibold">
                                    Seguridad del Sistema
                                </span>
                            </div>
                        </div>

                        <h1 className="text-2xl sm:text-3xl font-bold text-heading tracking-tight leading-tight">
                            Configuración Inicial de Administrador
                        </h1>
                        <p className="text-xs sm:text-sm text-body mt-2.5 leading-relaxed">
                            Para salvaguardar la plataforma académica, debes validar tu casilla de correo y establecer una contraseña segura antes de operar.
                        </p>
                    </div>

                    {/* Ruta de Activación (Stepper Interactivo) */}
                    <div className="space-y-3">
                        <span className="text-micro font-bold uppercase tracking-wider text-neutral block">
                            Ruta de Activación
                        </span>

                        {/* Paso 1: Validación de Correo */}
                        <div
                            className={`flex items-start gap-3.5 p-3.5 rounded-xl border transition-all ${
                                step === 1
                                    ? 'bg-secondary/40 border-primary/30 shadow-xs'
                                    : 'bg-success-bg/30 border-success-border/40'
                            }`}
                        >
                            <div
                                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold transition-colors ${
                                    step === 1
                                        ? 'bg-primary text-white'
                                        : 'bg-success text-white'
                                }`}
                            >
                                {step > 1 ? <CheckIcon size={16} strokeWidth={2.5} /> : <span>1</span>}
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between">
                                    <span className={`text-xs font-bold ${step === 1 ? 'text-primary' : 'text-success'}`}>
                                        Validación de Correo
                                    </span>
                                    {step > 1 && (
                                        <span className="text-micro font-bold text-success bg-white px-2 py-0.5 rounded-md border border-success-border/60">
                                            Verificado
                                        </span>
                                    )}
                                </div>
                                <p className="text-micro text-neutral mt-0.5 leading-relaxed">
                                    Verifica que tu casilla reciba notificaciones críticas y enlaces de recuperación.
                                </p>
                            </div>
                        </div>

                        {/* Paso 2: Nueva Contraseña */}
                        <div
                            className={`flex items-start gap-3.5 p-3.5 rounded-xl border transition-all ${
                                step === 2
                                    ? 'bg-secondary/40 border-primary/30 shadow-xs'
                                    : 'bg-surface border-border opacity-70'
                            }`}
                        >
                            <div
                                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold transition-colors ${
                                    step === 2
                                        ? 'bg-primary text-white'
                                        : 'bg-tertiary text-neutral'
                                }`}
                            >
                                <span>2</span>
                            </div>
                            <div className="min-w-0 flex-1">
                                <span className={`text-xs font-bold ${step === 2 ? 'text-primary' : 'text-neutral'}`}>
                                    Nueva Contraseña
                                </span>
                                <p className="text-micro text-neutral mt-0.5 leading-relaxed">
                                    Sustituye la clave provisoria por una credencial de al menos 12 caracteres.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Nota de Garantía de Seguridad Institucional */}
                    <div className="p-4 rounded-xl bg-tertiary/40 border border-secondary/60 text-xs text-body leading-relaxed space-y-1">
                        <span className="font-bold text-primary block">Gobernanza Institucional</span>
                        <p className="text-micro text-neutral leading-relaxed">
                            Las credenciales administrativas protegen la lista blanca de docentes autorizados, los modelos de IA y la trazabilidad de evaluaciones.
                        </p>
                    </div>
                </div>

                {/* Pie del Panel: Identidad de Sesión y Salida Segura */}
                <div className="pt-6 mt-6 border-t border-border flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                        <span className="text-micro font-bold text-neutral block uppercase tracking-wider">
                            Sesión Activa
                        </span>
                        <span className="text-xs font-bold text-heading truncate block mt-0.5" title={user?.correo || 'admin@smarteval.cl'}>
                            {user?.correo || 'admin@smarteval.cl'}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={handleSignOut}
                        className="px-3 py-1.5 text-neutral hover:text-error hover:bg-error-bg rounded-lg border border-border/80 hover:border-error-border transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-semibold shrink-0"
                        title="Cerrar Sesión"
                    >
                        <LogOutIcon size={14} />
                        <span>Cerrar Sesión</span>
                    </button>
                </div>
            </aside>

            {/* SUPERFICIE DE ACCIÓN / ÁREA DE TRABAJO (Derecha) */}
            <section className="lg:col-span-7 xl:col-span-8 p-6 sm:p-10 lg:p-12 xl:p-16 flex flex-col justify-center">
                <div className="max-w-2xl w-full mx-auto">
                    {/* PASO 1: Validación de Correo */}
                    {step === 1 && (
                        <div className="space-y-6">
                            <div>
                                <span className="text-micro font-bold uppercase tracking-wider text-primary mb-1 block">
                                    Paso 1 de 2 • Verificación de Casilla
                                </span>
                                <h2 className="text-xl sm:text-2xl font-bold text-heading tracking-tight">
                                    Validación de Correo Electrónico
                                </h2>
                                <p className="text-xs sm:text-sm text-neutral mt-1 leading-relaxed">
                                    SmartEval requiere validar que tu casilla pueda recibir notificaciones críticas de seguridad y enlaces de restablecimiento futuro antes de habilitar los privilegios de gestión.
                                </p>
                            </div>

                            {/* Tarjeta de Casilla Detectada */}
                            <div className="p-4 sm:p-5 rounded-2xl bg-surface border border-border shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-center gap-3.5 min-w-0">
                                    <div className="w-11 h-11 rounded-xl bg-tertiary flex items-center justify-center text-primary shrink-0">
                                        <MailIcon size={22} />
                                    </div>
                                    <div className="min-w-0">
                                        <span className="text-micro font-bold text-neutral uppercase tracking-wider block">
                                            Casilla de Correo Administrador
                                        </span>
                                        <span className="text-sm sm:text-base font-bold text-heading truncate block mt-0.5">
                                            {user?.correo || 'admin@smarteval.cl'}
                                        </span>
                                    </div>
                                </div>
                                <span className={`self-start sm:self-auto px-3 py-1 rounded-full text-micro font-bold border shrink-0 ${
                                    emailSent
                                        ? 'bg-success-bg text-success border-success-border'
                                        : 'bg-secondary text-primary border-primary/20'
                                }`}>
                                    {emailSent ? 'Enlace Enviado' : 'Pendiente'}
                                </span>
                            </div>

                            {/* Notificación de Éxito al Enviar */}
                            {emailSent && (
                                <div className="p-4 rounded-xl bg-success-bg border border-success-border text-success flex items-start gap-3 text-xs sm:text-sm leading-relaxed">
                                    <CircleCheckIcon size={20} className="shrink-0 mt-0.5" />
                                    <div>
                                        <span className="font-bold block">Enlace de verificación enviado</span>
                                        <span className="mt-0.5 block text-success/90">
                                            Hemos enviado un mensaje con el enlace de acceso seguro a <strong>{user?.correo || 'admin@smarteval.cl'}</strong>. Ábrelo para continuar con el Paso 2 o continúa directamente si ya confirmaste tu recepción.
                                        </span>
                                    </div>
                                </div>
                            )}

                            {/* Botones de Acción */}
                            <div className="space-y-3 pt-2">
                                <button
                                    type="button"
                                    onClick={handleSendVerificationEmail}
                                    disabled={isSendingEmail || countdown > 0}
                                    className="w-full inline-flex items-center justify-center gap-2 font-semibold rounded-xl text-sm sm:text-base px-6 py-3.5 bg-primary text-white hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-xs focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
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
                                    className="w-full inline-flex items-center justify-center gap-2 font-semibold rounded-xl text-xs sm:text-sm px-5 py-3 bg-surface text-heading border border-border hover:bg-tertiary transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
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
                            <div>
                                <span className="text-micro font-bold uppercase tracking-wider text-primary mb-1 block">
                                    Paso 2 de 2 • Credencial Definitiva
                                </span>
                                <h2 className="text-xl sm:text-2xl font-bold text-heading tracking-tight">
                                    Establecer Nueva Contraseña
                                </h2>
                                <p className="text-xs sm:text-sm text-neutral mt-1 leading-relaxed">
                                    Ingresa una nueva contraseña robusta para sustituir la clave provisoria generada durante el aprovisionamiento del sistema.
                                </p>
                            </div>

                            {/* Campos en Rejilla de 2 Columnas */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {/* Campo Nueva Contraseña */}
                                <div>
                                    <label className="block text-micro font-bold text-heading uppercase tracking-wider mb-1.5">
                                        Nueva Contraseña
                                    </label>
                                    <div className="relative">
                                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral">
                                            <LockIcon size={17} />
                                        </div>
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            placeholder="••••••••••••"
                                            required
                                            className="w-full pl-10 pr-10 py-2.5 bg-surface text-heading rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm placeholder:text-placeholder shadow-xs"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-neutral hover:text-heading transition-colors cursor-pointer"
                                            aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                                        >
                                            {showPassword ? <EyeOffIcon size={17} /> : <EyeIcon size={17} />}
                                        </button>
                                    </div>
                                </div>

                                {/* Campo Confirmar Contraseña */}
                                <div>
                                    <label className="block text-micro font-bold text-heading uppercase tracking-wider mb-1.5">
                                        Confirmar Contraseña
                                    </label>
                                    <div className="relative">
                                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral">
                                            <LockIcon size={17} />
                                        </div>
                                        <input
                                            type={showConfirmPassword ? 'text' : 'password'}
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            placeholder="••••••••••••"
                                            required
                                            className="w-full pl-10 pr-10 py-2.5 bg-surface text-heading rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm placeholder:text-placeholder shadow-xs"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                            className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-neutral hover:text-heading transition-colors cursor-pointer"
                                            aria-label={showConfirmPassword ? 'Ocultar confirmación' : 'Ver confirmación'}
                                        >
                                            {showConfirmPassword ? <EyeOffIcon size={17} /> : <EyeIcon size={17} />}
                                        </button>
                                    </div>
                                    {confirmPassword.length > 0 && !passwordsMatch && (
                                        <p className="text-micro text-error mt-1 flex items-center gap-1 font-medium">
                                            <AlertCircleIcon size={13} />
                                            Las contraseñas no coinciden.
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* Medidor de Fortaleza y Políticas en Rejilla Compacta */}
                            <div className="space-y-2.5 p-4 rounded-xl bg-surface border border-border shadow-xs">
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

                                {/* Rejilla de 5 Políticas de Seguridad */}
                                <div className="pt-2">
                                    <span className="text-micro font-bold text-neutral uppercase tracking-wider block mb-2">
                                        Políticas de seguridad obligatorias:
                                    </span>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        {passwordRules.map((rule) => (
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
                            </div>

                            {/* Barra de Acciones y Envío */}
                            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setStep(1)}
                                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-neutral hover:text-heading px-3 py-2 rounded-lg hover:bg-tertiary transition-colors cursor-pointer"
                                >
                                    <ArrowLeftIcon size={14} />
                                    <span>Volver al Paso 1</span>
                                </button>

                                <button
                                    type="submit"
                                    disabled={!canSubmitStep2}
                                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 font-semibold rounded-xl text-sm sm:text-base px-6 py-3 bg-primary text-white hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-xs focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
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
            </section>
        </div>
    );
};
