# Proposal: Autorregistro Docente con Lista Blanca Institucional y Recuperación de Contraseña

## Why

Actualmente, las cuentas de docentes son dadas de alta exclusivamente por el administrador del sistema a través de un aprovisionamiento manual que requiere ingresar contraseñas iniciales en el panel de administración. Este esquema presenta fricción operativa y riesgos de seguridad, ya que el administrador debe definir y comunicar contraseñas iniciales a cada profesor.

Se requiere que los propios docentes puedan autorregistrarse en la plataforma de manera autónoma, estableciendo su propia contraseña o ingresando directamente con su cuenta institucional de Microsoft (OAuth), pero manteniendo el control de acceso en manos de la administración. Para ello, el administrador gestionará una lista blanca de correos autorizados (`@utalca.cl`); únicamente los docentes cuyo correo figure en dicha lista podrán registrarse o acceder con rol `DOCENTE`. Asimismo, se debe asegurar que el flujo de restablecimiento de contraseña vía correo electrónico esté plenamente habilitado y validado para los docentes.

## What Changes

- **Tabla de Lista Blanca de Docentes (`tabla_docente_autorizado`):**
  - Creación de la tabla `public.tabla_docente_autorizado` en PostgreSQL con políticas RLS para almacenar correos `@utalca.cl` autorizados por el administrador.
  - Sincronización mandatoria en `backend/dev/schema.sql` y `backend/dev/rls_policies.sql`.
- **Autorregistro Docente con Validación de Lista Blanca (`auth-access`):**
  - En `AuthForm.tsx` y `AuthService.ts`: Al intentar registrar una cuenta con dominio `@utalca.cl`, el sistema valida previamente contra `tabla_docente_autorizado`. Si el correo está autorizado, se crea la cuenta con rol `DOCENTE` y la contraseña definida por el profesor. Si no figura en la lista, se bloquea el registro con un mensaje orientativo para contactar al administrador.
  - Los estudiantes (`@alumnos.utalca.cl`) continúan registrándose autónomamente sin requerir pre-autorización.
- **Acceso Institucional OAuth con Microsoft (`AuthCallbackView.tsx`):**
  - Al ingresar mediante Microsoft Entra ID (Azure AD), si el correo es `@utalca.cl`, se verifica su presencia en `tabla_docente_autorizado`. Si no está autorizado, se revoca la sesión y se muestra pantalla de acceso denegado.
- **Flujo de Confirmación de Correo y Recuperación de Contraseña:**
  - En `ConfirmEmailView.tsx`: Redirección dinámica según el rol del usuario (`/docente/cursos` para docentes, `/estudiante` para alumnos) en lugar de la ruta fija a `/estudiante`.
  - En `AuthForm.tsx` y `ResetPasswordForm.tsx`: Validación de que el envío de correos de recuperación (`resetPasswordForEmail`) y actualización de contraseñas funcione fluidamente para cuentas docentes.
- **Panel Administrativo de Docentes (`system-admin`):**
  - Modificación de `/admin/docentes` (`DocentesList.tsx` y `CreateDocenteModal.tsx`): El administrador ya no ingresa contraseñas temporales; ahora agrega correos institucionales a la lista blanca.
  - Visualización del estado de cada docente: `Registrado` (cuenta activa en `tabla_usuario`, con métricas de cursos) vs `Pendiente de registro` (autorizado en lista blanca pero aún no se ha registrado).
  - Eliminación y revocación segura: El administrador puede quitar una autorización no utilizada, o dar de baja a un docente registrado validando que no posea cursos asignados.

## Capabilities

### New Capabilities
<!-- Ninguna nueva capacidad raíz; se extienden capacidades de identidad y administración -->

### Modified Capabilities
- `auth-access`: Se modifica el requerimiento de alta de docentes para convertirlo en autorregistro condicionado por lista blanca institucional, manteniendo el rol `DOCENTE` asignado y soportando OAuth y restablecimiento de contraseña.
- `system-admin`: Se modifica el requerimiento de aprovisionamiento de docentes para transformarlo en gestión de lista blanca y auditoría de estado de registro sin manejo de contraseñas.

## Impact

- **Base de Datos / Backend:**
  - Nueva migración en `backend/dev/schema.sql` y `backend/dev/rls_policies.sql`: tabla `tabla_docente_autorizado`, índices, función de verificación `fn_es_docente_autorizado(p_correo)` y trigger de consistencia.
- **Servicios y APIs:**
  - `frontend/src/pages/api/admin/docentes.ts`: Adaptación de métodos `GET`, `POST` (autorizar correo) y `DELETE` (revocar/eliminar).
  - `frontend/src/services/access/AuthService.ts`: Validación de lista blanca en `signUp` y soporte de rol `DOCENTE`.
  - `frontend/src/services/access/AdminService.ts`: Tipos y métodos para docentes autorizados y registrados.
- **Componentes de Interfaz:**
  - `frontend/src/components/auth/AuthForm.tsx`: Mensajes de error claros ante intentos de registro no autorizados y textos inclusivos para docentes.
  - `frontend/src/components/auth/AuthCallbackView.tsx`: Validación de lista blanca tras login OAuth institucional.
  - `frontend/src/components/auth/ConfirmEmailView.tsx`: Redirección contextual por rol.
  - `frontend/src/components/admin/DocentesList.tsx` y `CreateDocenteModal.tsx`: Gestión de correos autorizados sin campo de contraseña.
