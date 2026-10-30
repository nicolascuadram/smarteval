import { describe, it, expect, vi, beforeEach } from 'vitest';
import { supabase } from '../utils/supabase';
import { AuthService } from '../services/AuthService';

vi.mock('../utils/supabase', () => {
    return {
        supabase: {
            auth: {
                signInWithPassword: vi.fn(),
                signInWithOAuth: vi.fn(),
                signUp: vi.fn(),
                resend: vi.fn(),
                resetPasswordForEmail: vi.fn(),
                updateUser: vi.fn(),
                getSession: vi.fn(),
                getUser: vi.fn(),
                signOut: vi.fn(),
                onAuthStateChange: vi.fn(),
                exchangeCodeForSession: vi.fn(),
            },
            from: vi.fn(),
            rpc: vi.fn(),
        },
    };
});

describe('AuthService - Recuperación de Contraseña con Brevo (Fase 2)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubGlobal('window', {
            location: {
                origin: 'http://localhost:4321',
            },
        });
    });

    describe('1. Validación de Correos Institucionales', () => {
        it('debe aceptar correos con dominio @utalca.cl', () => {
            expect(AuthService.isInstitutionalEmail('profesor@utalca.cl')).toBe(true);
            expect(AuthService.isInstitutionalEmail('PROFESOR@UTALCA.CL')).toBe(true);
            expect(AuthService.isInstitutionalEmail('  docente@utalca.cl  ')).toBe(true);
        });

        it('debe aceptar correos con dominio @alumnos.utalca.cl', () => {
            expect(AuthService.isInstitutionalEmail('estudiante@alumnos.utalca.cl')).toBe(true);
            expect(AuthService.isInstitutionalEmail('ESTUDIANTE@ALUMNOS.UTALCA.CL')).toBe(true);
            expect(AuthService.isInstitutionalEmail('  estudiante.19@alumnos.utalca.cl  ')).toBe(true);
        });

        it('debe aceptar correos institucionales de administración @smarteval.cl', () => {
            expect(AuthService.isInstitutionalEmail('admin@smarteval.cl')).toBe(true);
        });

        it('debe rechazar correos comerciales o inválidos', () => {
            expect(AuthService.isInstitutionalEmail('usuario@gmail.com')).toBe(false);
            expect(AuthService.isInstitutionalEmail('usuario@hotmail.com')).toBe(false);
            expect(AuthService.isInstitutionalEmail('usuario@yahoo.es')).toBe(false);
            expect(AuthService.isInstitutionalEmail('utalca.cl@otrodominio.com')).toBe(false);
            expect(AuthService.isInstitutionalEmail('')).toBe(false);
        });
    });

    describe('2. resetPassword', () => {
        it('debe lanzar error si el correo está vacío', async () => {
            await expect(AuthService.resetPassword('')).rejects.toThrow(
                'Ingresa tu correo para enviarte las instrucciones de recuperación.'
            );
        });

        it('debe lanzar error si el correo no es institucional', async () => {
            await expect(AuthService.resetPassword('alguien@gmail.com')).rejects.toThrow(
                'Debes ingresar un correo institucional válido.'
            );
        });

        it('debe invocar supabase.auth.resetPasswordForEmail con redirectTo a /auth/reset-password', async () => {
            const mockData = {};
            (supabase.auth.resetPasswordForEmail as any).mockResolvedValue({
                data: mockData,
                error: null,
            });

            const result = await AuthService.resetPassword('estudiante@alumnos.utalca.cl');

            expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith(
                'estudiante@alumnos.utalca.cl',
                expect.objectContaining({
                    redirectTo: expect.stringContaining('/auth/reset-password'),
                })
            );
            expect(result).toBe(mockData);
        });

        it('debe propagar errores devueltos por el proveedor Supabase/Brevo', async () => {
            (supabase.auth.resetPasswordForEmail as any).mockResolvedValue({
                data: null,
                error: { message: 'Error en servicio SMTP de Brevo' },
            });

            await expect(AuthService.resetPassword('profesor@utalca.cl')).rejects.toThrow(
                'Error en servicio SMTP de Brevo'
            );
        });
    });

    describe('3. updatePassword', () => {
        it('debe rechazar contraseñas con menos de 6 caracteres', async () => {
            await expect(AuthService.updatePassword('12345')).rejects.toThrow(
                'La contraseña debe tener al menos 6 caracteres.'
            );
            await expect(AuthService.updatePassword('')).rejects.toThrow(
                'La contraseña debe tener al menos 6 caracteres.'
            );
        });

        it('debe llamar a supabase.auth.updateUser con la nueva contraseña', async () => {
            const mockUser = { id: 'user-123' };
            (supabase.auth.updateUser as any).mockResolvedValue({
                data: { user: mockUser },
                error: null,
            });

            const res = await AuthService.updatePassword('NuevaClaveSegura2026!');

            expect(supabase.auth.updateUser).toHaveBeenCalledWith({
                password: 'NuevaClaveSegura2026!',
            });
            expect(res).toEqual({ user: mockUser });
        });

        it('debe propagar errores al fallar supabase.auth.updateUser', async () => {
            (supabase.auth.updateUser as any).mockResolvedValue({
                data: null,
                error: { message: 'Token de recuperación expirado' },
            });

            await expect(AuthService.updatePassword('NuevaClaveSegura2026!')).rejects.toThrow(
                'Token de recuperación expirado'
            );
        });
    });

    describe('4. signUp con confirmación por correo (Fase 3)', () => {
        it('debe validar que los campos de correo y contraseña no estén vacíos', async () => {
            await expect(AuthService.signUp('', '123456')).rejects.toThrow(
                'Por favor completa tu correo y contraseña.'
            );
            await expect(AuthService.signUp('alumno@alumnos.utalca.cl', '')).rejects.toThrow(
                'Por favor completa tu correo y contraseña.'
            );
        });

        it('debe rechazar correos que no sean institucionales', async () => {
            await expect(AuthService.signUp('externo@gmail.com', '123456')).rejects.toThrow(
                'Debes utilizar un correo institucional (@utalca.cl o @alumnos.utalca.cl).'
            );
        });

        it('debe rechazar contraseñas con menos de 6 caracteres', async () => {
            await expect(AuthService.signUp('alumno@alumnos.utalca.cl', '12345')).rejects.toThrow(
                'La contraseña debe tener al menos 6 caracteres.'
            );
        });

        it('debe invocar supabase.auth.signUp con emailRedirectTo apuntando a /auth/confirm', async () => {
            const mockData = {
                user: { id: 'usr-1', email: 'alumno@alumnos.utalca.cl' },
                session: null,
            };
            (supabase.auth.signUp as any).mockResolvedValue({
                data: mockData,
                error: null,
            });

            const res = await AuthService.signUp('alumno@alumnos.utalca.cl', 'MiPassword123!', 'Juan Pérez');

            expect(supabase.auth.signUp).toHaveBeenCalledWith({
                email: 'alumno@alumnos.utalca.cl',
                password: 'MiPassword123!',
                options: {
                    data: {
                        nombre_completo: 'Juan Pérez',
                        rol: 'ESTUDIANTE',
                    },
                    emailRedirectTo: 'http://localhost:4321/auth/confirm',
                },
            });
            expect(res).toBe(mockData);
        });

        it('debe rechazar registro docente @utalca.cl si no figura en lista blanca', async () => {
            (supabase.rpc as any).mockResolvedValue({
                data: false,
                error: null,
            });

            await expect(
                AuthService.signUp('profesor.noautorizado@utalca.cl', 'MiPassword123!', 'Profesor No')
            ).rejects.toThrow(
                'Tu correo institucional no se encuentra autorizado para registrarse como docente. Por favor, solicita acceso a la administración.'
            );
            expect(supabase.auth.signUp).not.toHaveBeenCalled();
        });

        it('debe permitir autorregistro docente @utalca.cl con rol DOCENTE si está en lista blanca', async () => {
            (supabase.rpc as any).mockResolvedValue({
                data: true,
                error: null,
            });

            const mockData = {
                user: { id: 'doc-1', email: 'profesor.habilitado@utalca.cl' },
                session: null,
            };
            (supabase.auth.signUp as any).mockResolvedValue({
                data: mockData,
                error: null,
            });

            const res = await AuthService.signUp(
                'profesor.habilitado@utalca.cl',
                'ClaveDocenteSegura2026!',
                'Profesor Autorizado'
            );

            expect(supabase.rpc).toHaveBeenCalledWith('fn_es_docente_autorizado', {
                p_correo: 'profesor.habilitado@utalca.cl',
            });
            expect(supabase.auth.signUp).toHaveBeenCalledWith({
                email: 'profesor.habilitado@utalca.cl',
                password: 'ClaveDocenteSegura2026!',
                options: {
                    data: {
                        nombre_completo: 'Profesor Autorizado',
                        rol: 'DOCENTE',
                    },
                    emailRedirectTo: 'http://localhost:4321/auth/confirm',
                },
            });
            expect(res).toBe(mockData);
        });

        it('debe propagar errores devueltos por supabase.auth.signUp', async () => {
            (supabase.auth.signUp as any).mockResolvedValue({
                data: null,
                error: { message: 'Database error saving user' },
            });

            await expect(AuthService.signUp('alumno@alumnos.utalca.cl', 'MiPassword123!')).rejects.toThrow(
                'Database error saving user'
            );
        });
    });

    describe('5. resendConfirmation (Fase 3)', () => {
        it('debe rechazar si el correo está vacío', async () => {
            await expect(AuthService.resendConfirmation('')).rejects.toThrow(
                'Ingresa tu correo para reenviar la confirmación.'
            );
        });

        it('debe rechazar si el correo no es institucional', async () => {
            await expect(AuthService.resendConfirmation('alguien@gmail.com')).rejects.toThrow(
                'Debes utilizar un correo institucional (@utalca.cl o @alumnos.utalca.cl).'
            );
        });

        it('debe invocar supabase.auth.resend con type signup y emailRedirectTo apuntando a /auth/confirm', async () => {
            const mockData = { messageId: 'msg-abc' };
            (supabase.auth.resend as any).mockResolvedValue({
                data: mockData,
                error: null,
            });

            const res = await AuthService.resendConfirmation('estudiante@alumnos.utalca.cl');

            expect(supabase.auth.resend).toHaveBeenCalledWith({
                type: 'signup',
                email: 'estudiante@alumnos.utalca.cl',
                options: {
                    emailRedirectTo: 'http://localhost:4321/auth/confirm',
                },
            });
            expect(res).toBe(mockData);
        });

        it('debe propagar errores devueltos por supabase.auth.resend', async () => {
            (supabase.auth.resend as any).mockResolvedValue({
                data: null,
                error: { message: 'Demasiadas solicitudes de reenvío. Intenta más tarde.' },
            });

            await expect(AuthService.resendConfirmation('estudiante@alumnos.utalca.cl')).rejects.toThrow(
                'Demasiadas solicitudes de reenvío. Intenta más tarde.'
            );
        });
    });

    describe('6. signInWithMicrosoft (Fase 4 - Azure AD OAuth)', () => {
        it('debe invocar supabase.auth.signInWithOAuth con azure, scopes y redirectTo a /auth/callback', async () => {
            const mockData = {
                provider: 'azure',
                url: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize?...',
            };
            (supabase.auth.signInWithOAuth as any).mockResolvedValue({
                data: mockData,
                error: null,
            });

            const result = await AuthService.signInWithMicrosoft();

            expect(supabase.auth.signInWithOAuth).toHaveBeenCalledWith({
                provider: 'azure',
                options: {
                    scopes: 'openid profile email',
                    redirectTo: 'http://localhost:4321/auth/callback',
                },
            });
            expect(result).toBe(mockData);
        });

        it('debe propagar errores cuando falla la conexión OAuth con Microsoft', async () => {
            (supabase.auth.signInWithOAuth as any).mockResolvedValue({
                data: null,
                error: { message: 'OAuth provider error: access_denied' },
            });

            await expect(AuthService.signInWithMicrosoft()).rejects.toThrow(
                'OAuth provider error: access_denied'
            );
        });
    });

    describe('7. exchangeCodeForSession (PKCE Exchange)', () => {
        it('debe invocar supabase.auth.exchangeCodeForSession con el código y retornar data', async () => {
            const mockData = {
                user: { id: 'user-123', email: 'docente@utalca.cl' },
                session: { access_token: 'fake-token' },
            };
            (supabase.auth.exchangeCodeForSession as any).mockResolvedValue({
                data: mockData,
                error: null,
            });

            const result = await AuthService.exchangeCodeForSession('pkce-auth-code-xyz');

            expect(supabase.auth.exchangeCodeForSession).toHaveBeenCalledWith('pkce-auth-code-xyz');
            expect(result).toBe(mockData);
        });

        it('debe lanzar error cuando el intercambio de código falla', async () => {
            (supabase.auth.exchangeCodeForSession as any).mockResolvedValue({
                data: null,
                error: { message: 'Invalid or expired auth code' },
            });

            await expect(AuthService.exchangeCodeForSession('invalid-code')).rejects.toThrow(
                'Invalid or expired auth code'
            );
        });
    });

    describe('8. isDocenteAutorizado (Lista blanca de docentes)', () => {
        it('debe invocar fn_es_docente_autorizado con el correo en minúsculas y retornar true si está autorizado', async () => {
            (supabase.rpc as any).mockResolvedValue({
                data: true,
                error: null,
            });

            const result = await AuthService.isDocenteAutorizado('  Docente.Prueba@utalca.cl  ');

            expect(supabase.rpc).toHaveBeenCalledWith('fn_es_docente_autorizado', {
                p_correo: 'docente.prueba@utalca.cl',
            });
            expect(result).toBe(true);
        });

        it('debe retornar false si fn_es_docente_autorizado retorna false', async () => {
            (supabase.rpc as any).mockResolvedValue({
                data: false,
                error: null,
            });

            const result = await AuthService.isDocenteAutorizado('noautorizado@utalca.cl');

            expect(result).toBe(false);
        });

        it('debe retornar false por seguridad si la llamada RPC falla', async () => {
            (supabase.rpc as any).mockResolvedValue({
                data: null,
                error: { message: 'RPC function error' },
            });

            const result = await AuthService.isDocenteAutorizado('docente@utalca.cl');

            expect(result).toBe(false);
        });
    });
});
