import { useState } from 'react';
import { AuthService } from '../../services/AuthService';

export const AuthForm = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    const handleSignIn = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMessage(null);
        setSuccessMessage(null);
        setLoading(true);

        try {
            await AuthService.signInWithPassword(email, password);
            setSuccessMessage('¡Inicio de sesión exitoso! Redirigiendo...');
            window.location.href = '/';
        } catch (err: any) {
            setErrorMessage(err.message || 'Ocurrió un error inesperado al iniciar sesión.');
        } finally {
            setLoading(false);
        }
    };

    const handleSignUp = async (e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault();
        setErrorMessage(null);
        setSuccessMessage(null);
        setLoading(true);

        try {
            await AuthService.signUp(email, password);
            setSuccessMessage('Cuenta registrada correctamente. Revisa tu correo si la verificación está activada.');
        } catch (err: any) {
            setErrorMessage(err.message || 'Ocurrió un error inesperado al crear la cuenta.');
        } finally {
            setLoading(false);
        }
    };

    const handleForgotPassword = async () => {
        setErrorMessage(null);
        setSuccessMessage(null);
        setLoading(true);

        try {
            await AuthService.resetPassword(email);
            setSuccessMessage('Se ha enviado un correo con instrucciones para restablecer tu contraseña.');
        } catch (err: any) {
            setErrorMessage(err.message || 'Ocurrió un error al enviar la solicitud de recuperación.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <form className="flex flex-col gap-4" onSubmit={handleSignIn}>
            {errorMessage && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2 rounded-lg">
                    {errorMessage}
                </div>
            )}
            {successMessage && (
                <div className="bg-green-50 border border-green-200 text-green-700 text-sm px-4 py-2 rounded-lg">
                    {successMessage}
                </div>
            )}

            <div className="flex flex-col gap-1">
                <label htmlFor="email" className="text-sm font-semibold text-heading">
                    Correo Electrónico:
                </label>
                <input
                    type="email"
                    id="email"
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
                <input
                    type="password"
                    id="password"
                    className="bg-white border border-border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary"
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    required
                />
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