import { useState, useEffect } from 'react';
import { AuthService } from '../../services/AuthService';
import { useAuth } from '../../hooks/useAuth';
import { loadUserProfile } from '../../stores/authStore';
import { getHomeRouteByRole, isAuthorizedForPath } from '../../utils/auth-helpers';
import { feedback } from '../../utils/feedback';
import { EyeIcon, EyeOffIcon } from '../icons/react/Icons';

export const AuthForm = () => {
    const { user, loading: authLoading } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);

    // Si el usuario ya está autenticado, redirigir automáticamente a su portal
    useEffect(() => {
        if (!authLoading && user) {
            const params = new URLSearchParams(window.location.search);
            const redirectParam = params.get('redirect');

            if (redirectParam && isAuthorizedForPath(redirectParam, user.rol)) {
                window.location.replace(redirectParam);
            } else {
                window.location.replace(getHomeRouteByRole(user.rol));
            }
        }
    }, [authLoading, user]);

    const handleSignIn = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            await AuthService.signInWithPassword(email, password);
            feedback.success('¡Inicio de sesión exitoso!', 'Redirigiendo a tu portal institucional...');

            const profile = await loadUserProfile(true);
            const params = new URLSearchParams(window.location.search);
            const redirectParam = params.get('redirect');

            if (profile) {
                if (redirectParam && isAuthorizedForPath(redirectParam, profile.rol)) {
                    window.location.replace(redirectParam);
                } else {
                    window.location.replace(getHomeRouteByRole(profile.rol));
                }
            } else {
                window.location.replace('/');
            }
        } catch (err: any) {
            feedback.error('Error al iniciar sesión', err.message || 'Ocurrió un error inesperado al iniciar sesión.');
            setLoading(false);
        }
    };

    const handleSignUp = async (e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault();
        setLoading(true);

        try {
            const data = await AuthService.signUp(email, password);
            feedback.success('¡Cuenta registrada con éxito!', 'Redirigiendo a tu portal...');

            if (data.user) {
                const profile = await loadUserProfile(true);
                if (profile) {
                    window.location.replace(getHomeRouteByRole(profile.rol));
                    return;
                }
            }
            window.location.replace('/estudiante');
        } catch (err: any) {
            feedback.error('Error al registrar cuenta', err.message || 'Ocurrió un error inesperado al crear la cuenta.');
            setLoading(false);
        }
    };

    const handleForgotPassword = async () => {
        setLoading(true);

        try {
            await AuthService.resetPassword(email);
            feedback.success('Instrucciones enviadas', 'Revisa tu bandeja de entrada para restablecer tu contraseña.');
        } catch (err: any) {
            feedback.error('Error en recuperación', err.message || 'Ocurrió un error al enviar la solicitud de recuperación.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <form className="flex flex-col gap-4" onSubmit={handleSignIn}>
            <div className="flex flex-col gap-1">
                <label htmlFor="email" className="text-sm font-semibold text-heading">
                    Correo Electrónico:
                </label>
                <input
                    type="email"
                    id="email"
                    name="email"
                    autoComplete="username"
                    className="bg-white border border-border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary"
                    placeholder="user@alumnos.utalca.cl"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={loading}
                    required
                />
            </div>
            <div className="flex flex-col gap-1">
                <div className="flex justify-between items-center">
                    <label htmlFor="password" className="text-sm font-semibold text-heading">Contraseña:</label>
                    <p
                        className="text-xs font-medium text-primary cursor-pointer hover:underline"
                        onClick={handleForgotPassword}
                    >
                        ¿Olvidaste tu contraseña?
                    </p>
                </div>
                <div className="relative w-full">
                    <input
                        type={showPassword ? 'text' : 'password'}
                        id="password"
                        name="password"
                        autoComplete="current-password"
                        className={`w-full bg-white border border-border rounded-lg pl-4 pr-11 py-2 focus:outline-none focus:ring-2 focus:ring-primary text-heading transition-colors ${!showPassword ? 'secure-password-mask' : ''}`}
                        style={!showPassword ? { WebkitTextSecurity: 'disc' } : undefined}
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
            <div className="flex justify-between gap-2">
                <button
                    type="button"
                    onClick={handleSignUp}
                    disabled={loading}
                    className="btn btn-secondary w-full"
                >
                    {loading ? 'Cargando...' : 'Crear Cuenta'}
                </button>
                <button
                    type="submit"
                    disabled={loading}
                    className="btn btn-primary w-full"
                >
                    {loading ? 'Cargando...' : 'Iniciar Sesión'}
                </button>
            </div>
        </form>
    );
};
