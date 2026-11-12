# Spec Delta: auth-access

## MODIFIED Requirements

### Requirement: Alta Administrativa de Docentes
El registro y acceso con facultades docentes DEBE (SHALL) requerir autorización previa del administrador mediante inclusión en la lista blanca de correos institucionales `@utalca.cl`, permitiendo al docente autorregistrarse de forma autónoma con credenciales propias o mediante acceso institucional OAuth de Microsoft y utilizar el servicio de recuperación de contraseña.

#### Scenario: Administrador registra un nuevo docente
- **WHEN** un usuario con rol `ADMIN` ingresa un correo institucional `@utalca.cl` en la lista blanca de docentes autorizados
- **THEN** el sistema registra el correo en `tabla_docente_autorizado` habilitando al docente para crear su cuenta autónomamente con rol `DOCENTE`.

#### Scenario: Intento de registrar un docente con dominio no docente
- **WHEN** el administrador o un usuario intenta registrar o autorizar un docente con dominio `@alumnos.utalca.cl` o `@smarteval.cl`
- **THEN** la operación es rechazada indicando que los docentes deben pertenecer exclusivamente al dominio `@utalca.cl`.

#### Scenario: Autorregistro exitoso de docente presente en lista blanca
- **WHEN** un docente cuyo correo `@utalca.cl` fue previamente autorizado en la lista blanca se registra con correo y contraseña propia o ingresa vía Microsoft OAuth
- **THEN** el sistema completa el registro, asigna el rol `DOCENTE` en `tabla_usuario` y redirige al usuario a su portal docente tras la confirmación.

#### Scenario: Rechazo de registro o acceso para correo docente no autorizado
- **WHEN** un usuario con correo `@utalca.cl` intenta registrarse o iniciar sesión sin haber sido incluido previamente en la lista blanca por el administrador
- **THEN** la operación es rechazada con un mensaje de acceso denegado indicando que el correo no está habilitado como docente por la administración.

#### Scenario: Restablecimiento de contraseña para cuentas docentes
- **WHEN** un docente registrado solicita la recuperación de su contraseña a través de su correo institucional `@utalca.cl`
- **THEN** el sistema despacha el correo con el enlace de recuperación y permite al docente actualizar su contraseña a través de `ResetPasswordForm`.
