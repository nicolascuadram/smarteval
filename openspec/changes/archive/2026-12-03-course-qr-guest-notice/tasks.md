# Tareas de Implementación: `course-qr-guest-notice`

- [x] **1. [feature-developer]** Verificar/agregar iconos Astro necesarios (`LockIcon.astro`, `InfoIcon.astro` si no existen en `frontend/src/assets/icons/`) respetando el estilo Lucide del proyecto.
- [x] **2. [feature-developer]** Actualizar `frontend/src/pages/c/[id].astro` para evaluar `!user` antes de redirigir (tanto en cursos públicos como restringidos) y renderizar la pantalla intermedia con `LockIcon`, pill informativo, explicación contextual, caja informativa y botón `Iniciar Sesión Institucional` hacia `/auth?redirect=...` (preservando `?src=qr`).
- [x] **3. [feature-developer]** Actualizar `frontend/src/components/cursos/CourseQrModal.tsx` agregando el aviso al docente (con `InfoIcon`) tanto en la vista modal como en el Modo Proyección en Aula, aclarando que el QR de asignatura exige autenticación institucional a diferencia del QR de evaluación.
- [x] **4. [qa-tester]** Agregar o actualizar pruebas unitarias/componentes en Vitest cubriendo el aviso en `CourseQrModal.tsx` (modal y modo proyección) y verificar el comportamiento de `/c/[id].astro`.
- [x] **5. [qa-tester]** Ejecutar verificación técnica completa en `frontend/`:
  - `pnpm test` (Vitest)
  - `pnpm build` (Astro SSR build)
  - `pnpm run design:detect` (verificación Impeccable sin errores)
