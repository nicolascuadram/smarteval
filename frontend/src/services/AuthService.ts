import { supabase } from '../utils/supabase';

export class AuthService {
    // Valida si un correo pertenece a la Universidad de Talca (@utalca.cl o @alumnos.utalca.cl)
    static isInstitutionalEmail(email: string): boolean {
        const lower = email.trim().toLowerCase();
        return lower.endsWith('@utalca.cl') || lower.endsWith('@alumnos.utalca.cl');
    }

    // Iniciar sesión básica con correo y contraseña
    static async signInWithPassword(email: string, password: string) {
        const cleanEmail = email.trim();

        if (!this.isInstitutionalEmail(cleanEmail)) {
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

    // Registro de nuevo usuario básico
    static async signUp(email: string, password: string, nombreCompleto?: string) {
        const cleanEmail = email.trim();

        if (!cleanEmail || !password) {
            throw new Error('Por favor completa tu correo y contraseña.');
        }

        if (!this.isInstitutionalEmail(cleanEmail)) {
            throw new Error('Debes utilizar un correo institucional (@utalca.cl o @alumnos.utalca.cl).');
        }

        if (password.length < 6) {
            throw new Error('La contraseña debe tener al menos 6 caracteres.');
        }

        const defaultName = nombreCompleto || cleanEmail.split('@')[0].replace('.', ' ');

        const { data, error } = await supabase.auth.signUp({
            email: cleanEmail,
            password,
            options: {
                data: {
                    nombre_completo: defaultName,
                    rol: 'ESTUDIANTE',
                },
            },
        });

        if (error) {
            throw new Error(error.message);
        }

        return data;
    }

    // Enviar correo de restablecimiento de contraseña
    static async resetPassword(email: string) {
        const cleanEmail = email.trim();

        if (!cleanEmail) {
            throw new Error('Ingresa tu correo para enviarte las instrucciones de recuperación.');
        }

        if (!this.isInstitutionalEmail(cleanEmail)) {
            throw new Error('Debes ingresar un correo institucional válido.');
        }

        const { data, error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
            redirectTo: `${window.location.origin}/auth/reset-password`,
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

    // Cerrar sesión del usuario activo
    static async signOut() {
        const { error } = await supabase.auth.signOut();
        if (error) {
            throw new Error(error.message);
        }
    }
}
