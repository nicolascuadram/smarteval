# Spec Delta: academic-courses

## MODIFIED Requirements

### Requirement: Creación y Unicidad de Cursos
El sistema DEBE (SHALL) permitir a los docentes registrar nuevas asignaturas académicas validando la obligatoriedad de campos, la selección de un período canónico con formato estructurado `YYYY-S` y la unicidad del par código-período.

#### Scenario: Creación exitosa de curso
- **WHEN** un docente titular envía nombre, código, descripción y selecciona un período válido con formato estructurado `YYYY-S` (ej: `2026-2`)
- **THEN** se crea el curso en `tabla_curso` vinculado al `ref_docente` del usuario y se retorna la entidad creada.

#### Scenario: Intento de duplicar código en el mismo período
- **WHEN** se intenta crear un curso con un código y período que ya existen en `tabla_curso`
- **THEN** el sistema rechaza la operación lanzando un error descriptivo por conflicto de unicidad (`23505`).

## ADDED Requirements

### Requirement: Acceso y Auditoría de Asignaturas mediante Código QR
El sistema DEBE (SHALL) resolver el acceso de estudiantes mediante códigos QR y enlaces `/c/[id_curso]`, aplicando las reglas de visibilidad pública o restringida y auditando el ingreso.

#### Scenario: Escaneo de código QR en curso con acceso público
- **WHEN** un estudiante escanea el código QR de un curso público
- **THEN** el sistema concede el acceso a la vista del curso y registra la interacción en `tabla_acceso` asociando `ref_curso`, `ref_usuario` y `tipo_acceso = 'QR_SCAN'`.

#### Scenario: Escaneo de código QR en curso restringido por estudiante autorizado
- **WHEN** un estudiante registrado escanea el QR de un curso privado y su correo institucional figura en `tabla_control_acceso`
- **THEN** el sistema valida satisfactoriamente su membresía y le redirige a la vista del curso registrando el acceso.

#### Scenario: Intento de acceso a curso restringido por estudiante no matriculado
- **WHEN** un usuario escanea el código QR de un curso privado pero su correo no figura en `tabla_control_acceso`
- **THEN** el sistema bloquea el acceso mostrando un mensaje claro de que no se encuentra matriculado en dicha asignatura.

### Requirement: Aplicación Incremental y Validación de Migraciones
El sistema DEBE (SHALL) proveer un mecanismo automatizado para aplicar migraciones incrementales de base de datos en entornos de desarrollo sin reiniciar ni truncar los datos existentes, manteniendo los esquemas maestros estrictamente sincronizados.

#### Scenario: Ejecución de migración incremental en desarrollo
- **WHEN** se ejecuta el script `pnpm run db:migrate` en un entorno de desarrollo con datos existentes
- **THEN** el sistema aplica de forma idempotente las nuevas sentencias DDL y funciones RPC desde `backend/dev/migrations/*.sql` preservando los registros de cursos, evaluaciones y archivos sin necesidad de resetear la base de datos.
