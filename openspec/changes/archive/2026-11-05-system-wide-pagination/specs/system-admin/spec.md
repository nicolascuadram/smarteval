# Spec Delta: system-admin

## MODIFIED Requirements

### Requirement: Alta Segura y Aprovisionamiento de Cuentas Docentes
El servicio de administración DEBE (SHALL) permitir al administrador gestionar la lista blanca de correos docentes `@utalca.cl` autorizados (`tabla_docente_autorizado`), validando el dominio institucional y permitiendo auditar la nómina de forma paginada sin manipular contraseñas iniciales.

#### Scenario: Creación exitosa de un nuevo docente institucional
- **WHEN** un administrador envía los datos de autorización para un nuevo docente institucional con correo `@utalca.cl`
- **THEN** el sistema registra el correo en la lista blanca de docentes autorizados (`tabla_docente_autorizado`) con estado pendiente de registro.

#### Scenario: Rechazo de correo no institucional
- **WHEN** se intenta registrar o autorizar un docente con un correo no corporativo (ej: `docente@gmail.com` o `@alumnos.utalca.cl`)
- **THEN** el sistema rechaza la solicitud con código HTTP 400 y mensaje de validación de dominio institucional.

#### Scenario: Incorporación de correo a la lista blanca docente
- **WHEN** un administrador ingresa una dirección de correo terminada en `@utalca.cl` para habilitar a un nuevo docente
- **THEN** el sistema valida el dominio, almacena el registro en `tabla_docente_autorizado` y lo presenta en estado pendiente de registro.

#### Scenario: Rechazo de correo no institucional en lista blanca
- **WHEN** un administrador intenta agregar a la lista blanca un correo que no pertenece al dominio `@utalca.cl`
- **THEN** el sistema rechaza la solicitud con código HTTP 400 informando que la lista blanca está reservada exclusivamente para el cuerpo docente `@utalca.cl`.

#### Scenario: Auditoría de estado de registro docente
- **WHEN** el administrador consulta el listado de docentes autorizados en `/admin/docentes`
- **THEN** el sistema retorna la nómina identificando para cada correo si se encuentra registrado (con cuenta activa y estadísticas de asignaturas) o en espera de registro por parte del profesor.

#### Scenario: Paginación de la tabla de docentes autorizados
- **WHEN** el administrador visualiza la nómina de docentes con más de 10 registros en `/admin/docentes`
- **THEN** la tabla segmenta a 10 docentes por página integrando controles de navegación interactivos en `TableFooter` sin alterar el desplazamiento vertical.
