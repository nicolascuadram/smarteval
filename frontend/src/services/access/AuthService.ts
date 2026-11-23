import { supabase } from '../../utils/supabase';
import type { Usuario } from '../../types/database.types';
import { validatePasswordStrength } from '@core/utils/password-validator';

export class AuthService {
    // Valida si un correo pertenece a la Universidad de Talca (@utalca.cl o @alumnos.utalca.cl)
    static isInstitutionalEmail(email: string): boolean {
        const lower = email.trim().toLowerCase();
        return (
            lower.endsWith('@utalca.cl') ||
            lower.endsWith('@alumnos.utalca.cl')
        );
    }

    // Valida si un correo de administrador cumple con el estándar RFC 5322
    static isAdminEmailValid(email: string): boolean {
        const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
        return emailRegex.test(email.trim());
    }

    // Obtiene el correo electrónico registrado para la cuenta de Administrador
    static async getAdminEmail(): Promise<string | null> {
        try {
            const { data, error } = await supabase
                .from('tabla_usuario')
                .select('correo')
                .eq('rol', 'ADMIN')
                .limit(1)
                .maybeSingle();

            if (error || !data) {
                return null;
            }
            return data.correo;
        } catch {
            return null;
        }
    }

    // Iniciar sesión básica con correo y contraseña
    static async signInWithPassword(email: string, password: string) {
        const cleanEmail = email.trim();

        if (!this.isInstitutionalEmail(cleanEmail) && !this.isAdminEmailValid(cleanEmail)) {
            throw new Error('Debes utilizar un correo institucional (@utalca.cl o @alumnos.utalca.cl).');
        }

        const { data, error } = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password,
        });

        if (error) {
            throw new Error(error.message);
        }

        return data;
    }

    // Verifica si un correo docente está pre-autorizado en la lista blanca o ya posee rol docente/admin
    static async isDocenteAutorizado(email: string): Promise<boolean> {
        const cleanEmail = email.trim().toLowerCase();
        const { data, error } = await supabase.rpc('fn_es_docente_autorizado', {
            p_correo: cleanEmail,
        });

        if (error) {
            console.error('Error al verificar autorización de docente:', error);
            return false;
        }

        return Boolean(data);
    }

    // Registro de nuevo usuario (ESTUDIANTE público o DOCENTE con lista blanca previa)
    static async signUp(email: string, password: string, nombreCompleto?: string) {
        const cleanEmail = email.trim();
        const lowerEmail = cleanEmail.toLowerCase();

        if (!cleanEmail || !password) {
            throw new Error('Por favor completa tu correo y contraseña.');
        }

        if (!this.isInstitutionalEmail(cleanEmail)) {
            throw new Error('Debes utilizar un correo institucional (@utalca.cl o @alumnos.utalca.cl).');
        }

        if (!validatePasswordStrength(password).isValid) {
            throw new Error('La contraseña debe cumplir con las políticas de seguridad (mínimo 12 caracteres, mayúscula, minúscula, número y carácter especial).');
        }

        let rol: 'ESTUDIANTE' | 'DOCENTE' = 'ESTUDIANTE';

        // Si el correo es de dominio docente (@utalca.cl), validar contra lista blanca
        if (lowerEmail.endsWith('@utalca.cl')) {
            const autorizado = await this.isDocenteAutorizado(lowerEmail);
            if (!autorizado) {
                throw new Error('Tu correo institucional no se encuentra autorizado para registrarse como docente. Por favor, solicita acceso a la administración.');
            }
            rol = 'DOCENTE';
        }

        const defaultName = nombreCompleto || cleanEmail.split('@')[0].replace('.', ' ');

        const { data, error } = await supabase.auth.signUp({
            email: cleanEmail,
            password,
            options: {
                data: {
                    nombre_completo: defaultName,
                    rol: rol,
                },
                emailRedirectTo: typeof window !== 'undefined' ? `${window.location.origin}/auth/confirm` : undefined,
            },
        });

        if (error) {
            throw new Error(error.message);
        }

        return data;
    }

    // Reenviar correo de confirmación de cuenta
    static async resendConfirmation(email: string) {
        const cleanEmail = email.trim();

        if (!cleanEmail) {
            throw new Error('Ingresa tu correo para reenviar la confirmación.');
        }

        if (!this.isInstitutionalEmail(cleanEmail)) {
            throw new Error('Debes utilizar un correo institucional (@utalca.cl o @alumnos.utalca.cl).');
        }

        const { data, error } = await supabase.auth.resend({
            type: 'signup',
            email: cleanEmail,
            options: {
                emailRedirectTo: typeof window !== 'undefined' ? `${window.location.origin}/auth/confirm` : undefined,
            },
        });

        if (error) {
            throw new Error(error.message);
        }

        return data;
    }

    // Registro exclusivo de un DOCENTE por parte del Administrador
    static async registerDocente(email: string, password: string, nombreCompleto: string) {
        const cleanEmail = email.trim().toLowerCase();
        const cleanName = nombreCompleto.trim();

        if (!cleanEmail || !password || !cleanName) {
            throw new Error('Todos los campos son obligatorios.');
        }

        if (!cleanEmail.endsWith('@utalca.cl')) {
            throw new Error('Las cuentas de docentes deben pertenecer exclusivamente al dominio @utalca.cl.');
        }

        if (!validatePasswordStrength(password).isValid) {
            throw new Error('La contraseña debe cumplir con las políticas de seguridad (mínimo 12 caracteres, mayúscula, minúscula, número y carácter especial).');
        }

        // 1. Crear el usuario en Supabase Auth con metadata de rol DOCENTE
        const { data, error } = await supabase.auth.signUp({
            email: cleanEmail,
            password,
            options: {
                data: {
                    nombre_completo: cleanName,
                    rol: 'DOCENTE',
                },
            },
        });

        if (error) {
            throw new Error(error.message);
        }

        // 2. Asegurar que en tabla_usuario quede explícitamente con rol DOCENTE
        if (data.user) {
            await supabase
                .from('tabla_usuario')
                .upsert({
                    id: data.user.id,
                    nombre_completo: cleanName,
                    correo: cleanEmail,
                    rol: 'DOCENTE',
                    updated_at: new Date().toISOString(),
                });
        }

        return data;
    }

    // Enviar correo de restablecimiento de contraseña
    static async resetPassword(email: string) {
        const cleanEmail = email.trim();

        if (!cleanEmail) {
            throw new Error('Ingresa tu correo para enviarte las instrucciones de recuperación.');
        }

        if (!this.isInstitutionalEmail(cleanEmail) && !this.isAdminEmailValid(cleanEmail)) {
            throw new Error('Debes ingresar un correo institucional válido.');
        }

        const { data, error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
            redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/auth/reset-password` : undefined,
        });

        if (error) {
            throw new Error(error.message);
        }

        return data;
    }

    // Enviar correo de verificación para onboarding de administrador
    static async sendAdminVerificationEmail(email: string) {
        const cleanEmail = email.trim();

        if (!cleanEmail) {
            throw new Error('Ingresa un correo para enviar la verificación.');
        }

        if (!this.isAdminEmailValid(cleanEmail)) {
            throw new Error('Debes ingresar un formato de correo electrónico válido.');
        }

        const { data, error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
            redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/admin/onboarding?step=2` : undefined,
        });

        if (error) {
            throw new Error(error.message);
        }

        return data;
    }

    // Completa el onboarding del administrador desactivando el flag de cambio obligatorio de clave
    static async completeAdminOnboarding() {
        const { data, error } = await supabase.rpc('fn_completar_onboarding_admin');

        if (error) {
            throw new Error(error.message);
        }

        try {
            const { $userProfile, setUserProfile } = await import('@core/stores/authStore');
            const current = $userProfile.get();
            if (current) {
                setUserProfile({
                    ...current,
                    requiere_cambio_clave: false,
                });
            }
        } catch {
            // Ignorar si se ejecuta fuera del entorno del navegador o en tests aislados
        }

        return data;
    }

    // Actualizar la contraseña del usuario en sesión activa de recuperación
    static async updatePassword(newPassword: string) {
        if (!newPassword || !validatePasswordStrength(newPassword).isValid) {
            throw new Error('La contraseña debe cumplir con las políticas de seguridad (mínimo 12 caracteres, mayúscula, minúscula, número y carácter especial).');
        }

        const { data, error } = await supabase.auth.updateUser({
            password: newPassword,
        });

        if (error) {
            throw new Error(error.message);
        }

        return data;
    }

    // Autenticación institucional con Microsoft (Azure AD OAuth)
    static async signInWithMicrosoft() {
        const { data, error } = await supabase.auth.signInWithOAuth({
            provider: 'azure',
            options: {
                scopes: 'openid profile email',
                redirectTo: `${window.location.origin}/auth/callback`,
            },
        });

        if (error) {
            throw new Error(error.message);
        }

        return data;
    }

    // Intercambia el código de autorización PKCE por una sesión activa
    static async exchangeCodeForSession(authCode: string) {
        const { data, error } = await supabase.auth.exchangeCodeForSession(authCode);
        if (error) {
            throw new Error(error.message);
        }
        return data;
    }

    // Obtiene el usuario autenticado actual desde Supabase Auth
    static async getCurrentUser() {
        const { data: { user }, error } = await supabase.auth.getUser();
        if (error || !user) {
            return null;
        }
        return user;
    }

    // Obtiene la sesión actual
    static async getSession() {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error || !session) {
            return null;
        }
        return session;
    }

    // Obtiene el perfil público del usuario desde tabla_usuario con fallback a datos de sesión
    static async getUserProfile(userId?: string): Promise<Usuario | null> {
        let targetId = userId;

        if (!targetId) {
            const user = await this.getCurrentUser();
            if (!user) return null;
            targetId = user.id;
        }

        const { data, error } = await supabase
            .from('tabla_usuario')
            .select('*')
            .eq('id', targetId)
            .single();

        if (error || !data) {
            // Si el usuario existe en auth pero no en tabla_usuario, sincronizar o retornar perfil sintético
            const authUser = await this.getCurrentUser();
            if (authUser && authUser.id === targetId) {
                const syntheticProfile: Usuario = {
                    id: authUser.id,
                    nombre_completo: authUser.user_metadata?.nombre_completo || authUser.email?.split('@')[0].replace('.', ' ') || 'Usuario',
                    correo: authUser.email || '',
                    rol: (authUser.user_metadata?.rol as any) || 'DOCENTE',
                    created_at: authUser.created_at,
                    updated_at: authUser.updated_at || authUser.created_at,
                };

                // Intentar insertar en tabla_usuario para consistencia futura
                Promise.resolve(
                    supabase
                        .from('tabla_usuario')
                        .insert(syntheticProfile)
                )
                    .then(() => {})
                    .catch(() => {});

                return syntheticProfile;
            }
            return null;
        }

        return data as Usuario;
    }

    // Suscribe a los cambios del estado de autenticación
    static onAuthStateChange(callback: (event: string, session: any) => void) {
        return supabase.auth.onAuthStateChange(callback);
    }

    // Cerrar sesión del usuario activo
    static async signOut() {
        const { error } = await supabase.auth.signOut();
        if (error) {
            throw new Error(error.message);
        }
    }
}
