# Tareas de Implementación: data-privacy-policy

## 1. Página Pública de Privacidad
- [x] (`feature-developer`) Crear `frontend/src/pages/privacidad.astro` con acceso público (`requireAuth={false}`), diseño conforme a `DESIGN.md` y las 5 secciones de tratamiento de datos (identidad `@utalca.cl`/`@alumnos.utalca.cl`, trazabilidad QR anónima en cursos públicos, Web Push revocable, IA vía OpenRouter sin datos personales de estudiantes y seguridad TLS/RLS).

## 2. Enlaces en Vistas Clave
- [x] (`feature-developer`) Añadir enlace accesible hacia `/privacidad` en `frontend/src/pages/index.astro`.
- [x] (`feature-developer`) Añadir enlace accesible hacia `/privacidad` en `frontend/src/pages/auth.astro` (o `frontend/src/components/auth/AuthSection.astro`).
- [x] (`feature-developer`) Añadir enlace accesible hacia `/privacidad` en `frontend/src/components/estudiantes/StudentProfileView.tsx`.

## 3. Pruebas y Verificación Técnica
- [x] (`qa-tester`) Agregar pruebas en `frontend/src/test/` verificando el enlace a `/privacidad` en `StudentProfileView.tsx` y la accesibilidad de la ruta pública.
- [x] (`qa-tester`) Ejecutar verificación completa: `pnpm --filter frontend test`, `pnpm --filter frontend build` y `pnpm run design:detect`.
