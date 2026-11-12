import type { RolUsuario } from '@core/types/database.types';

// Retorna la ruta inicial de destino para cada rol
export function getHomeRouteByRole(rol: RolUsuario): string {
    switch (rol) {
        case 'ADMIN':
            return '/admin/docentes';
        case 'DOCENTE':
            return '/docente';
        case 'ESTUDIANTE':
        default:
            return '/estudiante';
    }
}

// Verifica si un rol específico tiene permisos para acceder a una ruta
export function isAuthorizedForPath(pathname: string, rol: RolUsuario): boolean {
    // La landing pública '/' no está permitida para estudiantes en sesión activa
    if (pathname === '/' || pathname === '' || pathname === '/auth' || pathname === '/auth/') {
        return rol !== 'ESTUDIANTE';
    }
    if (pathname.startsWith('/admin')) {
        return rol === 'ADMIN';
    }
    if (pathname.startsWith('/docente')) {
        return rol === 'DOCENTE';
    }
    if (pathname.startsWith('/estudiante')) {
        return rol === 'ESTUDIANTE';
    }
    // Rutas públicas (ej. '/e/*', '/c/*')
    return true;
}
