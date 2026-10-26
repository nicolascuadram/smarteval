import { describe, it, expect, vi, beforeEach } from 'vitest';
import { supabase } from '../utils/supabase';
import { AuthService } from '../services/AuthService';

vi.mock('../utils/supabase', () => {
    return {
        supabase: {
            auth: {
                signInWithPassword: vi.fn(),
                signUp: vi.fn(),
                resetPasswordForEmail: vi.fn(),
                updateUser: vi.fn(),
                getSession: vi.fn(),
                getUser: vi.fn(),
                signOut: vi.fn(),
                onAuthStateChange: vi.fn(),
            },
            from: vi.fn(),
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
});
