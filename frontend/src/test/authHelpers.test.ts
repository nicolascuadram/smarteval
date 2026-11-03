import { describe, it, expect } from 'vitest';
import { getHomeRouteByRole, isAuthorizedForPath } from '../core/utils/auth-helpers';

describe('auth-helpers - Control de Rutas y Redireccionamiento por Rol', () => {
    describe('getHomeRouteByRole', () => {
        it('debe retornar /estudiante para rol ESTUDIANTE', () => {
            expect(getHomeRouteByRole('ESTUDIANTE')).toBe('/estudiante');
        });

        it('debe retornar /docente para rol DOCENTE', () => {
            expect(getHomeRouteByRole('DOCENTE')).toBe('/docente');
        });

        it('debe retornar /admin/docentes para rol ADMIN', () => {
            expect(getHomeRouteByRole('ADMIN')).toBe('/admin/docentes');
        });
    });

    describe('isAuthorizedForPath', () => {
        it('debe prohibir el acceso a la landing pública (/) para rol ESTUDIANTE', () => {
            expect(isAuthorizedForPath('/', 'ESTUDIANTE')).toBe(false);
            expect(isAuthorizedForPath('', 'ESTUDIANTE')).toBe(false);
            expect(isAuthorizedForPath('/auth', 'ESTUDIANTE')).toBe(false);
            expect(isAuthorizedForPath('/auth/', 'ESTUDIANTE')).toBe(false);
        });

        it('debe permitir el acceso a la landing pública (/) para roles no estudiantes (invitado, docente o admin)', () => {
            expect(isAuthorizedForPath('/', 'DOCENTE')).toBe(true);
            expect(isAuthorizedForPath('/', 'ADMIN')).toBe(true);
        });

        it('debe permitir acceso a rutas /estudiante exclusivamente a ESTUDIANTE', () => {
            expect(isAuthorizedForPath('/estudiante', 'ESTUDIANTE')).toBe(true);
            expect(isAuthorizedForPath('/estudiante/cursos', 'ESTUDIANTE')).toBe(true);
            expect(isAuthorizedForPath('/estudiante/perfil', 'ESTUDIANTE')).toBe(true);
            expect(isAuthorizedForPath('/estudiante', 'DOCENTE')).toBe(false);
            expect(isAuthorizedForPath('/estudiante', 'ADMIN')).toBe(false);
        });

        it('debe permitir acceso a rutas /docente exclusivamente a DOCENTE', () => {
            expect(isAuthorizedForPath('/docente', 'DOCENTE')).toBe(true);
            expect(isAuthorizedForPath('/docente/cursos', 'DOCENTE')).toBe(true);
            expect(isAuthorizedForPath('/docente', 'ESTUDIANTE')).toBe(false);
            expect(isAuthorizedForPath('/docente', 'ADMIN')).toBe(false);
        });

        it('debe permitir acceso a rutas /admin exclusivamente a ADMIN', () => {
            expect(isAuthorizedForPath('/admin/docentes', 'ADMIN')).toBe(true);
            expect(isAuthorizedForPath('/admin/metricas', 'ADMIN')).toBe(true);
            expect(isAuthorizedForPath('/admin/docentes', 'DOCENTE')).toBe(false);
            expect(isAuthorizedForPath('/admin/docentes', 'ESTUDIANTE')).toBe(false);
        });

        it('debe permitir acceso a rutas públicas de evaluación o curso (/e/*, /c/*)', () => {
            expect(isAuthorizedForPath('/e/eval-matematica-1', 'ESTUDIANTE')).toBe(true);
            expect(isAuthorizedForPath('/c/curso-fisica', 'ESTUDIANTE')).toBe(true);
            expect(isAuthorizedForPath('/escaner', 'ESTUDIANTE')).toBe(true);
        });
    });
});
