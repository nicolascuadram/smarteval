# Spec Delta: auth-access

## MODIFIED Requirements

### Requirement: Validación de Dominio Institucional
El sistema DEBE (SHALL) validar rigurosamente que las direcciones de correo de estudiantes y docentes pertenezcan a la Universidad de Talca (`@utalca.cl`, `@alumnos.utalca.cl`) antes de procesar su acceso, mientras que para la administración del sistema DEBE validar de forma separada que la casilla cumpla el formato RFC 5322 permitiendo cualquier dominio.

#### Scenario: Intento de autenticación con correo comercial no autorizado
- **WHEN** un usuario intenta iniciar sesión o registrarse en los flujos generales de estudiantes o docentes con un correo comercial no institucional como `usuario@gmail.com` o `test@yahoo.com`
- **THEN** el sistema rechaza la operación inmediatamente mediante `isInstitutionalEmail` lanzando un error explicativo sin consultar la base de datos de autenticación.

#### Scenario: Autenticación con correo institucional válido
- **WHEN** un estudiante o docente ingresa con un correo que finaliza en `@utalca.cl` o `@alumnos.utalca.cl`
- **THEN** el sistema valida el dominio mediante `isInstitutionalEmail` y procede a validar las credenciales contra el servicio de Supabase Auth.

#### Scenario: Autenticación de administrador con casilla de cualquier dominio
- **WHEN** un usuario intenta autenticarse en el panel administrativo y su correo cumple el formato estándar RFC 5322 mediante el validador `isAdminEmailValid`
- **THEN** el sistema aprueba la verificación de formato y procede a comprobar las credenciales en Supabase Auth con independencia del dominio de la casilla.

### Requirement: Protección de Rutas por Rol (RBAC)
Las vistas del sistema DEBEN (SHALL) estar segmentadas y protegidas según los privilegios del rol del usuario autenticado, interceptando de forma prioritaria a los administradores que tengan pendiente su configuración inicial de seguridad.

#### Scenario: Usuario no autenticado intenta acceder a panel docente
- **WHEN** una petición no autenticada solicita la ruta `/docente/cursos`
- **THEN** el sistema redirige al usuario hacia `/auth?redirect=%2Fdocente%2Fcursos`.

#### Scenario: Estudiante intenta acceder a panel administrativo
- **WHEN** un usuario con rol `ESTUDIANTE` accede a la ruta `/admin/configuracion-ia`
- **THEN** el guardia de seguridad bloquea el acceso y lo redirige automáticamente a su portal en `/estudiante`.

#### Scenario: Administrador con cambio de clave pendiente intenta acceder al panel administrativo
- **WHEN** un usuario con rol `ADMIN` y `requiere_cambio_clave === true` intenta acceder a cualquier ruta operativa `/admin/*` que no sea `/admin/onboarding`
- **THEN** el guardia de seguridad `AuthGuard` bloquea el acceso al panel operativo y redirige forzosamente hacia `/admin/onboarding`.

## ADDED Requirements

### Requirement: Precondición Operativa de Cuenta de Administrador
El sistema DEBE (SHALL) verificar que exista al menos una cuenta con rol `ADMIN` en la base de datos antes de permitir el inicio de los entornos de ejecución (`dev`, `prod`, `tunnel`), interrumpiendo el arranque y orientando al usuario a ejecutar `pnpm run init-admin` si no se detecta ninguna cuenta administrativa.

#### Scenario: Intento de inicio de entorno sin cuenta administradora inicializada
- **WHEN** el usuario ejecuta `pnpm run dev`, `pnpm run prod` o `pnpm run tunnel` y no existe ningún registro con `rol = 'ADMIN'` en `tabla_usuario`
- **THEN** el script pre-vuelo aborta el proceso inmediatamente con código de salida 1 e imprime un mensaje indicando que debe configurarse `ADMIN_EMAIL` en `.env` y ejecutarse `pnpm run init-admin`.

#### Scenario: Inicio de entorno exitoso con cuenta administradora existente
- **WHEN** el usuario ejecuta un comando de entorno y se detecta al menos un administrador en `tabla_usuario`
- **THEN** la verificación pre-vuelo es satisfactoria y el comando continúa con el levantamiento de los servicios y contenedores.

### Requirement: Onboarding Obligatorio y Validación de Correo para Administrador
El sistema DEBE (SHALL) exigir a todo usuario con rol `ADMIN` que posea la bandera `requiere_cambio_clave = true` completar un proceso de validación en dos pasos antes de habilitar su acceso al panel de administración: verificación de posesión de la casilla de correo mediante enlace transaccional y establecimiento obligatorio de una contraseña robusta de al menos 12 caracteres.

#### Scenario: Administrador en primer acceso intenta navegar fuera de la vista de onboarding
- **WHEN** un administrador con `requiere_cambio_clave = true` intenta ingresar directamente a `/admin/docentes` o interactuar con el sidebar administrativo
- **THEN** el sistema no renderiza el layout administrativo y lo mantiene confinado en `/admin/onboarding`.

#### Scenario: Envío de enlace de validación a la casilla de correo del administrador (Paso 1)
- **WHEN** el administrador pulsa "Enviar Correo de Verificación" en el Paso 1 de `/admin/onboarding`
- **THEN** el sistema genera y despacha un correo transaccional de verificación con un enlace seguro direccionado a `/admin/onboarding?step=2`, presentando un estado de espera y confirmación visual de envío.

#### Scenario: Verificación criptográfica de enlace y asignación de contraseña segura (Paso 2)
- **WHEN** el administrador accede mediante el enlace recibido en su correo hacia el Paso 2 de onboarding e introduce una contraseña de al menos 12 caracteres que cumple las políticas de complejidad (mayúsculas, minúsculas, números y símbolos)
- **THEN** el sistema actualiza la contraseña en Supabase Auth, cambia `requiere_cambio_clave = false` en `tabla_usuario` mediante función segura y redirige al administrador a su dashboard principal `/admin/docentes`.

#### Scenario: Rechazo de contraseña con longitud insuficiente o baja complejidad
- **WHEN** el administrador ingresa una contraseña con menos de 12 caracteres o que carezca de variedad de caracteres en el formulario del Paso 2
- **THEN** el sistema rechaza el envío, resalta los criterios de seguridad no cumplidos en tiempo real e impide la desactivación del flag `requiere_cambio_clave`.
