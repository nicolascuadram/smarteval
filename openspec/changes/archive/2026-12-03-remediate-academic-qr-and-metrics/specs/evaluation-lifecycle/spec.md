# Delta de Especificación: `evaluation-lifecycle`

## MODIFIED Requirements

### Requirement: Generación de Identificador Único y Códigos QR de Evaluación
El sistema DEBE (SHALL) asegurar que cada evaluación cuente con un `slug_url` UUID v4 persistente y único para resolver `/e/[id]`, estampando `?src=qr` en los códigos QR generados para distinguir escaneos de enlaces directos (`BUG-02`).

#### Scenario: Consulta de evaluación por identificador o slug
- **WHEN** una petición cliente o escaneo QR accede a `/e/[id]` e invoca `EvaluationService.getEvaluationById` o `getEvaluationBySlug`
- **THEN** el sistema resuelve la evaluación correspondiente junto a los datos del curso.

#### Scenario: Generación de QR de evaluación con parámetro de origen
- **WHEN** el docente abre `EvaluationQrModal` (o los modales/vistas de archivo que generan QR de evaluación)
- **THEN** la URL codificada en el QR incluye `?src=qr` (`/e/[id]?src=qr`), mientras que el botón "Copiar enlace" conserva la URL sin `?src=qr`.

### Requirement: Control de Acceso y Protección de Contenido para Estudiantes
El sistema DEBE (SHALL) restringir la visualización de archivos según el estado de la evaluación, permitiendo el ingreso de docentes/gestores autorizados en cursos restringidos y omitiendo el registro de acceso cuando esté `OCULTO` (`BUG-06`).

#### Scenario: Estudiante accede a evaluación en estado OCULTO
- **WHEN** un estudiante ingresa al repositorio `/e/[id]` de una evaluación que se encuentra en estado `OCULTO`
- **THEN** `EvaluationAccessGuard` muestra un aviso informativo de que el material aún no está liberado, no carga los enlaces de descarga y omite `recordAccess`.

#### Scenario: Docente o gestor autorizado accede a evaluación de curso restringido
- **WHEN** el docente titular, un co-docente, un ayudante en `tabla_gestor_curso` o un `ADMIN` ingresa a `/e/[id]` de un curso restringido
- **THEN** `EvaluationAccessGuard` concede acceso sin exigir su correo en `tabla_control_acceso`.

#### Scenario: Estudiante no matriculado intenta ver evaluación restringida
- **WHEN** un usuario no autorizado intenta acceder a una evaluación perteneciente a un curso con lista de acceso
- **THEN** el sistema deniega el acceso indicando que no cuenta con los permisos requeridos para esa asignatura.

### Requirement: Creación Rápida desde Estado Vacío de Evaluaciones
La tabla de evaluaciones del curso DEBE (SHALL) proveer un disparador interactivo en su mensaje de estado vacío que permita a docentes, administradores y ayudantes autorizados abrir el modal de creación de evaluación (`BUG-06`).

#### Scenario: Disparo de creación desde mensaje de tabla vacía
- **WHEN** un docente, co-docente, ayudante (`ESTUDIANTE` gestor) o administrador visualiza `EvaluationsTable` sin evaluaciones creadas
- **THEN** el componente de estado vacío presenta una llamada a la acción interactiva que abre el modal de creación de evaluación.

## ADDED Requirements

### Requirement: Retiro de Generador de Slugs Legacy en EvaluationService
El servicio `EvaluationService` DEBE (SHALL) generar `slug_url` exclusivamente mediante `crypto.randomUUID()`, prescindiendo del método muerto `generateSlug` (`TECH-01`).

#### Scenario: Creación de evaluación sin generateSlug legacy
- **WHEN** se inspecciona `EvaluationService.ts` tras la limpieza de código muerto
- **THEN** el método privado `generateSlug` ya no existe en la clase y toda nueva evaluación obtiene su `slug_url` vía `crypto.randomUUID()`.
