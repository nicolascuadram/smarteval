import { useState, useEffect } from 'react';
import { AuthService } from '@services/AuthService';
import { useAuth } from '@core/hooks/useAuth';
import { loadUserProfile } from '@core/stores/authStore';
import { getHomeRouteByRole, isAuthorizedForPath } from '@core/utils/auth-helpers';
import { feedback } from '@core/utils/feedback';
import { validatePasswordStrength } from '@core/utils/password-validator';
import { EyeIcon, EyeOffIcon, MailIcon, RotateCwIcon, AlertCircleIcon } from '@components/icons/react/Icons';
import { Modal } from '@components/ui';

export const AuthForm = () => {
    const { user, loading: authLoading } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [confirmationSentEmail, setConfirmationSentEmail] = useState<string | null>(null);
    const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
    const [resendLoading, setResendLoading] = useState(false);
    const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
    const [forgotEmail, setForgotEmail] = useState('');
    const [forgotLoading, setForgotLoading] = useState(false);
    const [forgotSuccess, setForgotSuccess] = useState(false);
    const [forgotError, setForgotError] = useState<string | null>(null);

    // Captura de errores en URL params (ej. OAuth con dominio no autorizado)
    useEffect(() => {
        if (typeof window === 'undefined') return;

        const params = new URLSearchParams(window.location.search);
        const errorParam = params.get('error');

        if (errorParam === 'unauthorized_domain' || errorParam === 'unauthorized') {
            feedback.error(
                'Acceso denegado',
                params.get('error_description') || 'Solo se permiten cuentas de correo institucionales (@utalca.cl o @alumnos.utalca.cl) autorizadas.'
            );

            // Limpiar los parámetros de error de la URL sin recargar la página
            const newUrl = new URL(window.location.href);
            newUrl.searchParams.delete('error');
            newUrl.searchParams.delete('error_description');
            window.history.replaceState({}, '', newUrl.pathname + (newUrl.search ? newUrl.search : ''));
        }
    }, []);

    // Si el usuario ya está autenticado, redirigir automáticamente a su portal
    useEffect(() => {
        if (!authLoading && user) {
            const params = new URLSearchParams(window.location.search);
            const redirectParam = params.get('redirect');

            if (redirectParam && redirectParam !== '/' && redirectParam !== '/auth' && isAuthorizedForPath(redirectParam, user.rol)) {
                window.location.replace(redirectParam);
            } else {
                window.location.replace(getHomeRouteByRole(user.rol));
            }
        }
    }, [authLoading, user]);

    const handleSignIn = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        const cleanEmail = email.trim().toLowerCase();

        try {
            await AuthService.signInWithPassword(cleanEmail, password);
            setUnconfirmedEmail(null);
            feedback.success('¡Inicio de sesión exitoso!', 'Redirigiendo a tu portal institucional...');

            const profile = await loadUserProfile(true);
            const params = new URLSearchParams(window.location.search);
            const redirectParam = params.get('redirect');

            if (profile) {
                if (redirectParam && redirectParam !== '/' && redirectParam !== '/auth' && isAuthorizedForPath(redirectParam, profile.rol)) {
                    window.location.replace(redirectParam);
                } else {
                    window.location.replace(getHomeRouteByRole(profile.rol));
                }
            } else {
                // Fallback seguro: nunca redirigir a la landing '/', dirigir al portal correspondiente
                const fallbackDest = cleanEmail.endsWith('@utalca.cl') ? '/docente' : '/estudiante';
                window.location.replace(fallbackDest);
            }
        } catch (err: any) {
            const errorMsg = err.message || '';
            const isEmailNotConfirmed =
                errorMsg.toLowerCase().includes('email not confirmed') ||
                errorMsg.toLowerCase().includes('email_not_confirmed');

            if (isEmailNotConfirmed) {
                setUnconfirmedEmail(email.trim());
                feedback.warning('Cuenta no confirmada', 'Debes confirmar tu correo electrónico antes de ingresar.');
            } else {
                setUnconfirmedEmail(null);
                feedback.error('Error al iniciar sesión', errorMsg || 'Ocurrió un error inesperado al iniciar sesión.');
            }
            setLoading(false);
        }
    };

    const handleSignUp = async (e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault();
        const cleanEmail = email.trim();
        setLoading(true);

        const passwordValidation = validatePasswordStrength(password);
        if (!passwordValidation.isValid) {
            feedback.error(
                'Contraseña no segura',
                'La contraseña debe contener al menos 12 caracteres, incluir mayúsculas, minúsculas, números y un carácter especial.'
            );
            setLoading(false);
            return;
        }

        try {
            const data = await AuthService.signUp(cleanEmail, password);

            if (data.user?.identities && data.user.identities.length === 0) {
                feedback.error(
                    'Cuenta existente',
                    'Ya existe una cuenta activa con este correo institucional. Por favor inicia sesión.'
                );
                setLoading(false);
                return;
            }

            if (!data.session) {
                setConfirmationSentEmail(cleanEmail);
                feedback.info(
                    'Confirma tu correo',
                    'Hemos enviado un enlace de activación a tu correo institucional.'
                );
                setLoading(false);
                return;
            }

            feedback.success('¡Cuenta registrada con éxito!', 'Redirigiendo a tu portal...');

            if (data.user) {
                const profile = await loadUserProfile(true);
                if (profile) {
                    window.location.replace(getHomeRouteByRole(profile.rol));
                    return;
                }
            }
            window.location.replace(cleanEmail.endsWith('@utalca.cl') ? '/docente/cursos' : '/estudiante');
        } catch (err: any) {
            feedback.error('Error al registrar cuenta', err.message || 'Ocurrió un error inesperado al crear la cuenta.');
            setLoading(false);
        }
    };

    const handleResendConfirmation = async (targetEmail: string) => {
        const cleanEmail = targetEmail.trim();
        if (!cleanEmail) {
            feedback.error('Error', 'No se ha especificado un correo para reenviar la confirmación.');
            return;
        }

        setResendLoading(true);
        try {
            await AuthService.resendConfirmation(cleanEmail);
            feedback.success(
                'Correo enviado',
                'Hemos reenviado el enlace de activación a tu correo institucional.'
            );
        } catch (err: any) {
            feedback.error(
                'Error al reenviar',
                err.message || 'Ocurrió un error al intentar reenviar el correo de confirmación.'
            );
        } finally {
            setResendLoading(false);
        }
    };

    const handleOpenForgotPassword = () => {
        setForgotEmail(email); // Precarga el correo si el usuario ya lo escribió en el login
        setForgotSuccess(false);
        setForgotError(null);
        setIsForgotModalOpen(true);
    };

    const handleCloseForgotPassword = () => {
        if (!forgotLoading) {
            setIsForgotModalOpen(false);
        }
    };

    const handleSendRecoveryLink = async (e: React.FormEvent) => {
        e.preventDefault();
        setForgotError(null);

        const cleanEmail = forgotEmail.trim();
        if (!cleanEmail) {
            setForgotError('Ingresa tu correo institucional.');
            return;
        }

        if (!AuthService.isInstitutionalEmail(cleanEmail)) {
            setForgotLoading(true);
            const adminEmail = await AuthService.getAdminEmail();
            if (!adminEmail || adminEmail.trim().toLowerCase() !== cleanEmail.toLowerCase()) {
                setForgotError('Debes utilizar un correo institucional (@utalca.cl o @alumnos.utalca.cl).');
                setForgotLoading(false);
                return;
            }
        } else {
            setForgotLoading(true);
        }

        try {
            await AuthService.resetPassword(cleanEmail);
            setForgotSuccess(true);
            feedback.success('Instrucciones enviadas', 'Revisa tu bandeja de entrada para restablecer tu contraseña.');
        } catch (err: any) {
            const msg = err.message || 'Ocurrió un error al enviar el enlace de recuperación.';
            setForgotError(msg);
            feedback.error('Error en recuperación', msg);
        } finally {
            setForgotLoading(false);
        }
    };

    return (
        <>
            {confirmationSentEmail ? (
                <div className="flex flex-col items-center text-center gap-4 bg-surface p-6 sm:p-8 rounded-xl border border-border shadow-sm w-full">
                    <div className="w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                        <MailIcon size={32} />
                    </div>
                    <div className="flex flex-col gap-2">
                        <h2 className="text-xl font-bold text-heading">
                            ¡Confirma tu cuenta!
                        </h2>
                        <p className="text-sm text-neutral max-w-sm leading-relaxed">
                            Hemos enviado un enlace de activación a{' '}
                            <strong className="text-heading font-semibold break-all">{confirmationSentEmail}</strong>.
                        </p>
                    </div>
                    <div className="bg-tertiary/60 border border-border/80 rounded-xl p-3.5 text-left w-full text-xs text-neutral space-y-1">
                        <p className="font-semibold text-heading">Nota orientativa:</p>
                        <p>• Si no lo encuentras en tu bandeja de entrada, revisa tu carpeta de Spam.</p>
                        <p>• El enlace tiene una vigencia limitada por motivos de seguridad.</p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 w-full pt-2">
                        <button
                            type="button"
                            onClick={() => handleResendConfirmation(confirmationSentEmail)}
                            disabled={resendLoading}
                            className="btn btn-secondary w-full text-sm inline-flex items-center justify-center gap-2"
                        >
                            {resendLoading && <RotateCwIcon size={16} className="animate-spin" />}
                            {resendLoading ? 'Reenviando...' : '¿No recibiste el correo? Reenviar enlace'}
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setConfirmationSentEmail(null);
                                setPassword('');
                            }}
                            className="btn btn-primary w-full text-sm"
                        >
                            Volver al inicio de sesión
                        </button>
                    </div>
                </div>
            ) : (
                <form className="flex flex-col justify-between h-full w-full" onSubmit={handleSignIn}>
                    <div className="flex flex-col gap-4">
                        {unconfirmedEmail && (
                            <div className="bg-warning-bg border border-warning-border text-heading rounded-lg p-3.5 flex flex-col gap-2 text-xs">
                                <div className="flex items-start gap-2">
                                    <AlertCircleIcon size={18} className="shrink-0 text-warning mt-0.5" />
                                    <div>
                                        <strong className="font-semibold block text-heading">Cuenta no confirmada</strong>
                                        <p className="text-warning">
                                            Debes confirmar tu correo electrónico antes de ingresar. Hemos enviado un correo a <strong className="font-medium break-all">{unconfirmedEmail}</strong>.
                                        </p>
                                    </div>
                                </div>
                                <div className="flex justify-end pt-1">
                                    <button
                                        type="button"
                                        onClick={() => handleResendConfirmation(unconfirmedEmail)}
                                        disabled={resendLoading}
                                        className="btn btn-secondary btn-sm text-xs inline-flex items-center gap-1.5"
                                    >
                                        {resendLoading && <RotateCwIcon size={14} className="animate-spin" />}
                                        {resendLoading ? 'Reenviando...' : 'Reenviar enlace de confirmación'}
                                    </button>
                                </div>
                            </div>
                        )}
                        <div className="flex flex-col gap-1">
                            <label htmlFor="email" className="text-sm font-semibold text-heading">
                                Correo Electrónico:
                            </label>
                            <input
                                type="email"
                                id="email"
                                name="email"
                                autoComplete="username"
                                className="bg-surface border border-border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary"
                                placeholder="Tu correo institucional"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                disabled={loading}
                                required
                            />
                        </div>
                        <div className="flex flex-col gap-1">
                            <div className="flex justify-between items-center">
                                <label htmlFor="password" className="text-sm font-semibold text-heading">Contraseña:</label>
                                <button
                                    type="button"
                                    className="text-xs font-medium text-primary hover:underline cursor-pointer bg-transparent border-0 p-0 focus:outline-none"
                                    onClick={handleOpenForgotPassword}
                                >
                                    ¿Olvidaste tu contraseña?
                                </button>
                            </div>
                            <div className="relative w-full">
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    id="password"
                                    name="password"
                                    autoComplete="current-password"
                                    className={`w-full bg-surface border border-border rounded-lg pl-4 pr-11 py-2 focus:outline-none focus:ring-2 focus:ring-primary text-heading transition-colors ${!showPassword ? 'secure-password-mask' : ''}`}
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
                    </div>
                    <div className="flex justify-between gap-2 mt-6 lg:mt-4">
                        <button
                            type="button"
                            onClick={handleSignUp}
                            disabled={loading}
                            className="btn btn-secondary w-full h-11 text-sm font-semibold"
                        >
                            {loading ? 'Cargando...' : 'Crear Cuenta'}
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="btn btn-primary w-full h-11 text-sm font-semibold"
                        >
                            {loading ? 'Cargando...' : 'Iniciar Sesión'}
                        </button>
                    </div>
                </form>
            )}

            {/* Modal interactivo de recuperación de contraseña */}
            <Modal
                isOpen={isForgotModalOpen}
                onClose={handleCloseForgotPassword}
                title={forgotSuccess ? '¡Correo Enviado!' : 'Recuperar Contraseña'}
                subtitle={forgotSuccess ? undefined : 'Te enviaremos un enlace seguro a tu correo institucional para restablecerla.'}
                maxWidth="md"
                disableBackdropClick={forgotLoading}
            >
                {forgotSuccess ? (
                    <div className="p-6 flex flex-col items-center text-center gap-4">
                        <div className="w-14 h-14 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                            <MailIcon size={30} />
                        </div>
                        <div className="flex flex-col gap-1.5">
                            <h3 className="text-lg font-bold text-heading">
                                Revisa tu bandeja de entrada
                            </h3>
                            <p className="text-sm text-neutral max-w-sm leading-relaxed">
                                Hemos enviado las instrucciones de recuperación a{' '}
                                <strong className="text-heading font-semibold break-all">{forgotEmail}</strong>.
                            </p>
                        </div>
                        <div className="bg-tertiary/60 border border-border/80 rounded-xl p-3.5 text-left w-full text-xs text-neutral space-y-1">
                            <span className="font-semibold text-heading block mb-1">
                                ¿No recibiste el correo?
                            </span>
                            <p>• Revisa tu carpeta de spam o correo no deseado.</p>
                            <p>• Verifica que tu cuenta institucional esté escrita correctamente.</p>
                            <p>• El enlace tiene una vigencia limitada por motivos de seguridad.</p>
                        </div>
                        <div className="w-full flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={handleCloseForgotPassword}
                                className="btn btn-primary w-full sm:w-auto text-sm"
                            >
                                Volver al Inicio de Sesión
                            </button>
                        </div>
                    </div>
                ) : (
                    <form onSubmit={handleSendRecoveryLink} className="p-6 flex flex-col gap-4">
                        {forgotError && (
                            <div className="bg-error-bg border border-error-border text-error text-xs rounded-lg p-3 flex items-start gap-2">
                                <AlertCircleIcon size={16} className="shrink-0 mt-0.5" />
                                <span>{forgotError}</span>
                            </div>
                        )}

                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="recovery-email" className="text-sm font-semibold text-heading">
                                Correo Institucional:
                                <span className="text-error"> *</span>
                            </label>
                            <div className="relative">
                                <input
                                    type="email"
                                    id="recovery-email"
                                    name="recovery-email"
                                    autoComplete="email"
                                    className="w-full bg-surface border border-border rounded-lg pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary text-heading"
                                    placeholder="ejemplo@utalca.cl o @alumnos.utalca.cl"
                                    value={forgotEmail}
                                    onChange={(e) => {
                                        setForgotEmail(e.target.value);
                                        if (forgotError) setForgotError(null);
                                    }}
                                    disabled={forgotLoading}
                                    required
                                />
                                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral pointer-events-none">
                                    <MailIcon size={18} />
                                </div>
                            </div>
                            <p className="text-xs text-neutral">
                                Válido únicamente para cuentas @utalca.cl o @alumnos.utalca.cl
                            </p>
                        </div>

                        <div className="flex justify-end items-center gap-3 pt-2">
                            <button
                                type="button"
                                onClick={handleCloseForgotPassword}
                                className="btn btn-secondary btn-sm"
                                disabled={forgotLoading}
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                disabled={forgotLoading}
                                className="btn btn-primary btn-sm inline-flex items-center gap-2"
                            >
                                {forgotLoading && <RotateCwIcon size={16} className="animate-spin" />}
                                {forgotLoading ? 'Enviando enlace...' : 'Enviar enlace de recuperación'}
                            </button>
                        </div>
                    </form>
                )}
            </Modal>
        </>
    );
};
