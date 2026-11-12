# Tasks: Autorregistro Docente con Lista Blanca Institucional

## 1. Esquema de Base de Datos y Políticas RLS

- [x] 1.1 Crear migración SQL incremental en `backend/dev/migrations/08_tabla_docente_autorizado.sql` y sincronizar en `backend/dev/schema.sql` con la definición de `tabla_docente_autorizado`, restricciones de dominio `@utalca.cl`, índices y la función `public.fn_es_docente_autorizado(p_correo)`.
- [x] 1.2 Actualizar la función trigger `handle_new_user()` en `backend/dev/schema.sql` para validar que los usuarios con correo `@utalca.cl` figuren en `tabla_docente_autorizado` para obtener el rol `DOCENTE`.
- [x] 1.3 Definir políticas RLS en `backend/dev/rls_policies.sql` para `tabla_docente_autorizado` restringiendo el acceso administrativo exclusivamente a usuarios con rol `ADMIN`.

## 2. API Backend y Servicios de Administración

- [x] 2.1 Actualizar el endpoint `frontend/src/pages/api/admin/docentes.ts` para gestionar la lista blanca: `GET` (nómina con estado `Registrado` o `Pendiente`), `POST` (autorización de correo `@utalca.cl` sin contraseña) y `DELETE` (revocación de autorización o baja protegida).
- [x] 2.2 Actualizar `frontend/src/services/access/AdminService.ts` adaptando los métodos y tipos para consultar la lista consolidada de autorizados y registrar/revocar autorizaciones.

## 3. Flujo de Autenticación, Registro y Confirmación

- [x] 3.1 Actualizar `frontend/src/services/access/AuthService.ts` (`signUp`) para pre-validar lista blanca de docentes mediante `fn_es_docente_autorizado` y configurar rol `DOCENTE` con contraseña definida por el usuario.
- [x] 3.2 Actualizar `frontend/src/components/auth/AuthForm.tsx` para soportar el autorregistro de docentes, mostrando mensajes de denegación claros si el correo no está autorizado y textos inclusivos en el envío de confirmación.
- [x] 3.3 Actualizar `frontend/src/components/auth/AuthCallbackView.tsx` (OAuth Microsoft) para validar lista blanca en correos `@utalca.cl`, denegando el acceso y cerrando sesión si no están autorizados.
- [x] 3.4 Actualizar `frontend/src/components/auth/ConfirmEmailView.tsx` para redirigir dinámicamente según el rol institucional (`/docente/cursos` para docentes, `/estudiante` para alumnos).

## 4. Interfaz de Administración de Docentes

- [x] 4.1 Modificar `frontend/src/components/admin/CreateDocenteModal.tsx` convirtiéndolo en modal de autorización de docente (ingreso de correo `@utalca.cl` y nombre opcional, sin campos de contraseña).
- [x] 4.2 Actualizar `frontend/src/components/admin/DocentesList.tsx` para visualizar docentes autorizados con badges de estado (`Registrado` / `Pendiente de registro`), asignaturas y confirmación de baja.

## 5. Pruebas y Verificación

- [x] 5.1 Actualizar y expandir las pruebas unitarias en `frontend/src/test/AuthService.test.ts` validando el autorregistro docente condicionado por lista blanca y el restablecimiento de contraseñas.
- [x] 5.2 Ejecutar la suite completa de pruebas de frontend con `pnpm --dir frontend test` y verificación estricta de tipado con `pnpm --dir frontend exec tsc --noEmit`.

## Workflow follow-up

- Aplicar el cambio con el flujo `openspec-apply-change`.
- Ejecutar `pnpm openspec archive docente-whitelist-self-registration` tras la verificación exitosa para sincronizar los specs maestros.
