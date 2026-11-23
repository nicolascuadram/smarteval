# Spec Delta: auth-access

## MODIFIED Requirements

### Requirement: Autoregistro Público de Estudiantes
Cualquier estudiante con correo institucional DEBE (SHALL) poder registrarse en la plataforma de forma autónoma, garantizando que el rol asignado sea exclusivamente `ESTUDIANTE` y que la contraseña cumpla con las políticas estrictas de seguridad (mínimo 12 caracteres, mayúscula, minúscula, número y símbolo).

#### Scenario: Registro exitoso desde el formulario público
- **WHEN** un usuario completa el formulario de registro con un correo institucional válido y una contraseña de al menos 12 caracteres que satisface los 5 criterios de complejidad
- **THEN** se crea el usuario en Supabase Auth con metadatos `{ rol: 'ESTUDIANTE' }` y se envía el enlace de confirmación a su correo.

#### Scenario: Rechazo de autoregistro ante contraseña débil o incompleta
- **WHEN** un usuario intenta registrarse con una contraseña de menos de 12 caracteres o que carece de variedad requerida (mayúsculas, minúsculas, números o caracteres especiales)
- **THEN** el sistema bloquea el envío, emite un mensaje de error mediante el componente de feedback indicando los criterios de seguridad requeridos y `AuthService.signUp` rechaza la operación si es invocada directamente.

## ADDED Requirements

### Requirement: Estandarización y Validación Estricta de Contraseñas
Todo flujo de creación o actualización de contraseñas en el sistema DEBE (SHALL) exigir el cumplimiento simultáneo de 5 reglas de seguridad: mínimo 12 caracteres, mayúscula, minúscula, número y símbolo especial, tanto en la interfaz de usuario como en la capa de servicios.

#### Scenario: Restablecimiento de contraseña exitoso con contraseña robusta
- **WHEN** un usuario en `/auth/reset-password` introduce una contraseña que satisface los 5 criterios y confirma su coincidencia exacta
- **THEN** el sistema habilita el botón de acción, invoca exitosamente `AuthService.updatePassword` y notifica al usuario del cambio completado.

#### Scenario: Bloqueo de restablecimiento ante contraseña débil
- **WHEN** un usuario en `/auth/reset-password` introduce una contraseña de menos de 12 caracteres o carente de alguno de los 4 grupos de caracteres obligatorios
- **THEN** el botón de envío se mantiene deshabilitado, la interfaz muestra el estado incompleto de los requisitos en la lista de verificación y `AuthService.updatePassword` rechaza la solicitud arrojando un error descriptivo si se invoca.

#### Scenario: Consistencia de validación entre cliente y servicio
- **WHEN** cualquier llamada a `AuthService.signUp`, `AuthService.updatePassword` o `AuthService.registerDocente` recibe una contraseña que no cumple los 5 criterios
- **THEN** el método de servicio arroja inmediatamente una excepción explicativa sin delegar la solicitud a Supabase Auth.
