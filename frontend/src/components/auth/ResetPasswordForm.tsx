import React, { useState, useEffect } from 'react';
import { AuthService } from '@services/access/AuthService';
import { feedback } from '@core/utils/feedback';
import { validatePasswordStrength } from '@core/utils/password-validator';
import { PasswordStrengthMeter } from '@components/auth/PasswordStrengthMeter';
import {
    EyeIcon,
    EyeOffIcon,
    LockIcon,
    RotateCwIcon,
    CircleCheckIcon,
    AlertCircleIcon,
    LogInIcon,
} from '@components/icons/react/Icons';

type RecoveryStatus = 'verifying' | 'valid' | 'invalid' | 'success';

export const ResetPasswordForm: React.FC = () => {
    const [status, setStatus] = useState<RecoveryStatus>('verifying');
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [loading, setLoading] = useState(false);

    // Validación y detección del enlace de recuperación
    useEffect(() => {
        let isMounted = true;

        const verifyRecoverySession = async () => {
            if (typeof window === 'undefined') return;

            // 1. Detectar si Supabase envió parámetros de error en hash o query params
            const hash = window.location.hash.replace(/^#/, '');
            const search = window.location.search;
            const hashParams = new URLSearchParams(hash);
            const searchParams = new URLSearchParams(search);

            const hasError = hashParams.get('error') || searchParams.get('error');
            const errorDescription = hashParams.get('error_description') || searchParams.get('error_description');

            if (hasError || errorDescription) {
                if (isMounted) {
                    setStatus('invalid');
                    setErrorMessage(
                        errorDescription
                            ? decodeURIComponent(errorDescription.replace(/\+/g, ' '))
                            : 'El enlace de recuperación es inválido o ha expirado.'
                    );
                }
                return;
            }

            // 2. Suscribirse al evento de cambio de autenticación para capturar PASSWORD_RECOVERY
            const { data: { subscription } } = AuthService.onAuthStateChange((event, session) => {
                if (!isMounted) return;
                if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) {
                    setStatus('valid');
                    setErrorMessage(null);
                }
            });

            // 3. Consultar si ya existe sesión de recuperación activa en el cliente
            try {
                const session = await AuthService.getSession();
                if (!isMounted) return;

                if (session) {
                    setStatus('valid');
                    return;
                }

                const hasTokenInHash = hash.includes('access_token') || hash.includes('type=recovery');
                const hasCodeInSearch = searchParams.has('code');

                // Si no hay token de recuperación en la URL ni sesión activa
                if (!hasTokenInHash && !hasCodeInSearch) {
                    setStatus('invalid');
                    setErrorMessage('El enlace de recuperación es inválido o ha expirado.');
                }
            } catch {
                if (isMounted) {
                    setStatus('invalid');
                    setErrorMessage('El enlace de recuperación es inválido o ha expirado.');
                }
            }

            // 4. Temporizador de seguridad: si pasados 2.5s no se valida la sesión, pasar a inválido
            const timer = setTimeout(() => {
                if (isMounted) {
                    setStatus((current) => (current === 'verifying' ? 'invalid' : current));
                    setErrorMessage('El enlace de recuperación es inválido o ha expirado.');
                }
            }, 2500);

            return () => {
                subscription.unsubscribe();
                clearTimeout(timer);
            };
        };

        const cleanupPromise = verifyRecoverySession();

        return () => {
            isMounted = false;
            cleanupPromise.then((cleanup) => cleanup && cleanup());
        };
    }, []);

    // Validaciones en tiempo real
    const passwordValidation = validatePasswordStrength(password);
    const isMatch = password === confirmPassword && confirmPassword.length > 0;
    const hasConfirm = confirmPassword.length > 0;
    const canSubmit = passwordValidation.isValid && isMatch && !loading;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!passwordValidation.isValid) {
            feedback.error(
                'Contraseña inválida',
                'La contraseña debe cumplir con las políticas de seguridad (mínimo 12 caracteres, mayúscula, minúscula, número y carácter especial).'
            );
            return;
        }

        if (password !== confirmPassword) {
            feedback.error('Error de coincidencia', 'Las contraseñas no coinciden.');
            return;
        }

        setLoading(true);
        setErrorMessage(null);

        try {
            await AuthService.updatePassword(password);

            // Cerrar la sesión de recuperación para garantizar un inicio de sesión limpio
            await AuthService.signOut().catch(() => {});

            setStatus('success');
            feedback.success(
                '¡Contraseña actualizada!',
                'Tu contraseña ha sido restablecida exitosamente. Inicia sesión con tus nuevas credenciales.'
            );

            // Redirección a /auth tras confirmación visual
            setTimeout(() => {
                window.location.replace('/auth');
            }, 2500);
        } catch (err: any) {
            const msg = err.message || 'No se pudo actualizar la contraseña. Por favor intenta nuevamente.';
            setErrorMessage(msg);
            feedback.error('Error al guardar', msg);
            setLoading(false);
        }
    };

    // 1. Estado: Verificando token de recuperación
    if (status === 'verifying') {
        return (
            <div className="bg-surface rounded-2xl border border-border p-8 shadow-sm max-w-md w-full flex flex-col items-center text-center gap-4">
                <div className="w-14 h-14 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <RotateCwIcon size={26} className="animate-spin" />
                </div>
                <div className="flex flex-col gap-1">
                    <h2 className="text-lg font-bold text-heading">
                        Verificando enlace...
                    </h2>
                    <p className="text-xs text-neutral">
                        Validando tus credenciales de recuperación de acceso institucional.
                    </p>
                </div>
            </div>
        );
    }

    // 2. Estado: Enlace inválido o expirado
    if (status === 'invalid') {
        return (
            <div className="bg-surface rounded-2xl border border-border p-8 shadow-sm max-w-md w-full flex flex-col items-center text-center gap-5">
                <div className="w-16 h-16 rounded-full bg-error-bg text-error flex items-center justify-center shrink-0">
                    <AlertCircleIcon size={32} />
                </div>
                <div className="flex flex-col gap-2">
                    <h2 className="text-xl font-bold text-heading">
                        Enlace no válido o expirado
                    </h2>
                    <p className="text-sm text-neutral leading-relaxed">
                        {errorMessage || 'El enlace de recuperación es inválido o ha expirado.'}
                    </p>
                    <p className="text-xs text-neutral/80">
                        Por motivos de seguridad, los enlaces de recuperación solo pueden usarse una vez y tienen una duración determinada.
                    </p>
                </div>
                <div className="w-full pt-2">
                    <a
                        href="/auth"
                        className="btn btn-primary w-full inline-flex items-center justify-center gap-2"
                    >
                        <LogInIcon size={18} />
                        <span>Volver a Iniciar Sesión</span>
                    </a>
                </div>
            </div>
        );
    }

    // 3. Estado: Éxito tras actualizar contraseña
    if (status === 'success') {
        return (
            <div className="bg-surface rounded-2xl border border-border p-8 shadow-sm max-w-md w-full flex flex-col items-center text-center gap-5">
                <div className="w-16 h-16 rounded-full bg-success-bg text-success flex items-center justify-center shrink-0">
                    <CircleCheckIcon size={36} />
                </div>
                <div className="flex flex-col gap-2">
                    <h2 className="text-xl font-bold text-heading">
                        ¡Contraseña Actualizada!
                    </h2>
                    <p className="text-sm text-neutral leading-relaxed">
                        Tu contraseña se ha restablecido exitosamente. Serás redirigido al portal de inicio de sesión en unos instantes...
                    </p>
                </div>
                <div className="w-full pt-2">
                    <a
                        href="/auth"
                        className="btn btn-primary w-full inline-flex items-center justify-center gap-2"
                    >
                        <LogInIcon size={18} />
                        <span>Ir a Iniciar Sesión ahora</span>
                    </a>
                </div>
            </div>
        );
    }

    // 4. Estado: Sesión de recuperación válida - Formulario de cambio de contraseña
    return (
        <div className="bg-surface rounded-2xl border border-border p-8 shadow-sm max-w-md w-full flex flex-col gap-6">
            <div className="flex flex-col items-center text-center gap-2">
                <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                    <LockIcon size={24} />
                </div>
                <h1 className="text-2xl font-bold text-heading">
                    Restablecer Contraseña
                </h1>
                <p className="text-sm text-neutral">
                    Ingresa y confirma tu nueva contraseña para recuperar el acceso a tu cuenta.
                </p>
            </div>

            {errorMessage && (
                <div className="bg-error-bg border border-error-border text-error text-xs rounded-lg p-3 flex items-start gap-2">
                    <AlertCircleIcon size={16} className="shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                {/* Campo: Nueva Contraseña */}
                <div className="flex flex-col gap-1.5">
                    <label htmlFor="new-password" className="text-sm font-semibold text-heading">
                        Nueva Contraseña:
                        <span className="text-error"> *</span>
                    </label>
                    <div className="relative">
                        <input
                            type={showPassword ? 'text' : 'password'}
                            id="new-password"
                            name="new-password"
                            autoComplete="new-password"
                            className={`w-full bg-surface border border-border rounded-lg pl-4 pr-11 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary text-heading transition-colors ${!showPassword ? 'secure-password-mask' : ''}`}
                            style={!showPassword ? ({ WebkitTextSecurity: 'disc' } as React.CSSProperties) : undefined}
                            placeholder="••••••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            disabled={loading}
                            required
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral hover:text-heading transition-colors focus:outline-none rounded cursor-pointer"
                            title={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                            aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                            tabIndex={-1}
                        >
                            {showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                        </button>
                    </div>
                </div>

                {/* Campo: Confirmar Contraseña */}
                <div className="flex flex-col gap-1.5">
                    <label htmlFor="confirm-password" className="text-sm font-semibold text-heading">
                        Confirmar Contraseña:
                        <span className="text-error"> *</span>
                    </label>
                    <div className="relative">
                        <input
                            type={showConfirmPassword ? 'text' : 'password'}
                            id="confirm-password"
                            name="confirm-password"
                            autoComplete="new-password"
                            className={`w-full bg-surface border border-border rounded-lg pl-4 pr-11 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary text-heading transition-colors ${!showConfirmPassword ? 'secure-password-mask' : ''}`}
                            style={!showConfirmPassword ? ({ WebkitTextSecurity: 'disc' } as React.CSSProperties) : undefined}
                            placeholder="Repite la nueva contraseña"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            disabled={loading}
                            required
                        />
                        <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral hover:text-heading transition-colors focus:outline-none rounded cursor-pointer"
                            title={showConfirmPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                            aria-label={showConfirmPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                            tabIndex={-1}
                        >
                            {showConfirmPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                        </button>
                    </div>
                </div>

                {/* Medidor de Fortaleza de Contraseña */}
                <PasswordStrengthMeter password={password} />

                {/* Validación de coincidencia de contraseñas */}
                {hasConfirm && (
                    <div className={`flex items-center gap-1.5 text-xs px-1 ${isMatch ? 'text-success font-medium' : 'text-error font-medium'}`}>
                        {isMatch ? (
                            <CircleCheckIcon size={14} className="text-success" />
                        ) : (
                            <AlertCircleIcon size={14} className="text-error" />
                        )}
                        <span>{isMatch ? 'Las contraseñas coinciden' : 'Las contraseñas no coinciden'}</span>
                    </div>
                )}

                {/* Botón: Guardar Nueva Contraseña */}
                <button
                    type="submit"
                    disabled={!canSubmit}
                    className="btn btn-primary w-full py-2.5 flex items-center justify-center gap-2 mt-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {loading && <RotateCwIcon size={18} className="animate-spin" />}
                    {loading ? 'Guardando contraseña...' : 'Guardar Nueva Contraseña'}
                </button>
            </form>
        </div>
    );
};
