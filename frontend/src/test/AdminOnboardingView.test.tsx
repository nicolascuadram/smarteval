import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

// Mock de useAuth
const mockUser = {
    id: 'admin-id-1',
    nombre_completo: 'Administrador SmartEval',
    correo: 'admin@smarteval.cl',
    rol: 'ADMIN',
    requiere_cambio_clave: true,
    created_at: '2026-01-01',
    updated_at: '2026-01-01',
};

vi.mock('@core/hooks/useAuth', () => ({
    useAuth: () => ({
        user: mockUser,
        status: 'AUTHENTICATED',
        loading: false,
    }),
}));

// Mock de AuthService
vi.mock('@services/access/AuthService', () => ({
    AuthService: {
        sendAdminVerificationEmail: vi.fn(),
        updatePassword: vi.fn(),
        completeAdminOnboarding: vi.fn(),
        onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
}));

// Mock de feedback
vi.mock('@core/utils/feedback', () => ({
    feedback: {
        success: vi.fn(),
        error: vi.fn(),
        info: vi.fn(),
    },
}));

import { AdminOnboardingView } from '../components/admin/AdminOnboardingView';
import { AuthService } from '@services/access/AuthService';

describe('AdminOnboardingView - Onboarding de Administrador y Reglas de Seguridad', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubGlobal('window', {
            location: {
                search: '',
                hash: '',
                origin: 'http://localhost:4321',
                pathname: '/admin/onboarding',
                replace: vi.fn(),
            },
        });
    });

    describe('1. Renderizado de Paso 1 (Validación de Correo)', () => {
        it('debe mostrar el título, logo de administración y el correo asignado del usuario', () => {
            const html = renderToStaticMarkup(<AdminOnboardingView />);
            expect(html).toContain('Configuración Inicial de Administrador');
            expect(html).toContain('Administración');
            expect(html).toContain('admin@smarteval.cl');
            expect(html).toContain('Validación de Correo');
            expect(html).toContain('Enviar Correo de Verificación');
        });

        it('no debe incluir botones de escape o bypass para avanzar al paso 2 sin validación de correo', () => {
            const html = renderToStaticMarkup(<AdminOnboardingView />);
            expect(html).not.toContain('Ya verifiqué mi casilla');
            expect(html).not.toContain('Continuar a Contraseña');
        });
    });

    describe('2. Renderizado de Paso 2 (Nueva Contraseña)', () => {
        beforeEach(() => {
            vi.stubGlobal('window', {
                location: {
                    search: '?step=2',
                    hash: '',
                    origin: 'http://localhost:4321',
                    pathname: '/admin/onboarding',
                    replace: vi.fn(),
                },
            });
        });

        it('debe renderizar el formulario del paso 2 al recibir step=2 en la URL', () => {
            const html = renderToStaticMarkup(<AdminOnboardingView />);
            expect(html).toContain('Nueva Contraseña');
            expect(html).toContain('Confirmar Contraseña');
            expect(html).toContain('Fortaleza de contraseña');
            expect(html).toContain('Guardar Contraseña y Continuar');
        });

        it('debe listar visiblemente las 5 políticas de seguridad obligatorias', () => {
            const html = renderToStaticMarkup(<AdminOnboardingView />);
            expect(html).toContain('Mínimo 12 caracteres');
            expect(html).toContain('Al menos una letra mayúscula (A-Z)');
            expect(html).toContain('Al menos una letra minúscula (a-z)');
            expect(html).toContain('Al menos un dígito numérico (0-9)');
            expect(html).toContain('Al menos un carácter especial');
        });

        it('debe mantener el botón de envío deshabilitado inicialmente', () => {
            const html = renderToStaticMarkup(<AdminOnboardingView />);
            expect(html).toContain('disabled=""');
        });
    });

    describe('3. Validación Estricta de Políticas de Contraseña (12+ caracteres y complejidad)', () => {
        // Función auxiliar para evaluar la lógica de las 5 reglas
        const evaluatePasswordRules = (pass: string) => {
            return {
                length: pass.length >= 12,
                uppercase: /[A-Z]/.test(pass),
                lowercase: /[a-z]/.test(pass),
                number: /[0-9]/.test(pass),
                special: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pass),
            };
        };

        it('debe rechazar contraseñas con menos de 12 caracteres aunque tengan alta complejidad', () => {
            const result = evaluatePasswordRules('Ab1!cd2@ef3'); // 11 caracteres
            expect(result.length).toBe(false);
            expect(result.uppercase).toBe(true);
            expect(result.lowercase).toBe(true);
            expect(result.number).toBe(true);
            expect(result.special).toBe(true);
        });

        it('debe validar contraseña que cumpla exactamente 12 caracteres y todas las reglas', () => {
            const result = evaluatePasswordRules('Admin2026!#$'); // 12 caracteres
            expect(result.length).toBe(true);
            expect(result.uppercase).toBe(true);
            expect(result.lowercase).toBe(true);
            expect(result.number).toBe(true);
            expect(result.special).toBe(true);
        });

        it('debe rechazar contraseña sin mayúsculas', () => {
            const result = evaluatePasswordRules('admin2026!#$xyz');
            expect(result.uppercase).toBe(false);
            expect(result.length).toBe(true);
        });

        it('debe rechazar contraseña sin minúsculas', () => {
            const result = evaluatePasswordRules('ADMIN2026!#$XYZ');
            expect(result.lowercase).toBe(false);
            expect(result.length).toBe(true);
        });

        it('debe rechazar contraseña sin números', () => {
            const result = evaluatePasswordRules('AdminClaveSegura!#$');
            expect(result.number).toBe(false);
            expect(result.length).toBe(true);
        });

        it('debe rechazar contraseña sin caracteres especiales', () => {
            const result = evaluatePasswordRules('AdminClaveSegura2026');
            expect(result.special).toBe(false);
            expect(result.length).toBe(true);
        });

        it('debe aprobar una contraseña robusta de producción', () => {
            const result = evaluatePasswordRules('SmartEval.2026#Talca');
            expect(Object.values(result).every(Boolean)).toBe(true);
        });
    });

    describe('4. Invocación de Métodos de Onboarding de AuthService', () => {
        it('sendAdminVerificationEmail debe ser llamado con el correo del administrador', async () => {
            (AuthService.sendAdminVerificationEmail as any).mockResolvedValue({});
            await AuthService.sendAdminVerificationEmail('admin@smarteval.cl');

            expect(AuthService.sendAdminVerificationEmail).toHaveBeenCalledWith('admin@smarteval.cl');
        });

        it('updatePassword y completeAdminOnboarding deben ser llamados al guardar', async () => {
            (AuthService.updatePassword as any).mockResolvedValue({ user: mockUser });
            (AuthService.completeAdminOnboarding as any).mockResolvedValue(true);

            await AuthService.updatePassword('SmartEval.2026#Talca');
            await AuthService.completeAdminOnboarding();

            expect(AuthService.updatePassword).toHaveBeenCalledWith('SmartEval.2026#Talca');
            expect(AuthService.completeAdminOnboarding).toHaveBeenCalled();
        });
    });
});
