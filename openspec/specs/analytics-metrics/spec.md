# analytics-metrics Specification

## Purpose
Proveer un centro analítico que consolide métricas de uso, adopción tecnológica e interacción estudiantil en la plataforma SmartEval, ofreciendo dashboards diferenciados para docentes (enfocados en sus cursos y evaluaciones) y administradores (gobernanza y métricas globales).

## Requirements

### Requirement: Consolidación de Métricas Docentes por Curso
El sistema DEBE (SHALL) permitir a los usuarios con rol `DOCENTE` consultar métricas agregadas de actividad académica correspondientes exclusivamente a sus cursos y evaluaciones, permitiendo la visualización consolidada o filtrada por asignatura.

#### Scenario: Docente consulta métricas de todas sus asignaturas
- **WHEN** un docente autenticado accede al panel `/docente/metricas` sin seleccionar un curso específico
- **THEN** el sistema calcula y presenta los KPIs agregados considerando todos los cursos donde el usuario es titular o colaborador, mostrando el total de cursos, evaluaciones, materiales, estudiantes enrolados y accesos históricos.

#### Scenario: Docente filtra métricas por una asignatura específica
- **WHEN** el docente selecciona un curso determinado en el selector del panel de métricas
- **THEN** el sistema recalcula los indicadores mostrando exclusivamente las evaluaciones, documentos, lista blanca de estudiantes y registros de acceso pertenecientes a dicho curso.

#### Scenario: Docente sin cursos asignados consulta panel de métricas
- **WHEN** un docente recién incorporado que aún no posee asignaturas creadas accede al panel de métricas
- **THEN** el sistema presenta el panel con valores en cero y mensajes orientativos invitando a crear su primer curso y evaluaciones.

---

### Requirement: Desglose de Origen y Visibilidad de Documentos Docentes
El sistema DEBE (SHALL) clasificar y cuantificar los archivos de evaluación del docente según su origen de autoría (`IA`, `PLANTILLA`, `SUBIDO`) y su estado de disponibilidad (`VISIBLE`, `OCULTO`, `PROGRAMADO`).

#### Scenario: Cuantificación de adopción de herramientas de autoría
- **WHEN** el docente visualiza el desglose de documentos en su panel de métricas
- **THEN** el sistema computa el porcentaje y cantidad exacta de materiales generados mediante IA, elaborados con el editor de plantillas y subidos manualmente en formato PDF.

#### Scenario: Balance de visibilidad y archivos programados
- **WHEN** el docente examina el estado de sus recursos académicos
- **THEN** el sistema reporta la distribución de archivos inmediatamente visibles, archivos ocultos y archivos con publicación programada para el futuro.

---

### Requirement: Monitoreo de Interacción y Accesos QR Estudiantiles
El sistema DEBE (SHALL) presentar al docente estadísticas de interacción de los alumnos con los repositorios de evaluación, contrastando escaneos de códigos QR con accesos por enlace directo y destacando las evaluaciones más visitadas.

#### Scenario: Visualización de interacciones QR y accesos directos
- **WHEN** el docente consulta la sección de accesos de su dashboard
- **THEN** el sistema desglosa el total de ingresos registrados en `tabla_acceso` clasificándolos en escaneos QR (`QR_SCAN`) y visitas por enlace directo (`DIRECT_LINK`), además de la proporción de estudiantes identificados versus anónimos.

#### Scenario: Ranking de evaluaciones más consultadas
- **WHEN** se visualiza la tabla de actividad por evaluación
- **THEN** el sistema lista las evaluaciones ordenadas descendentemente por cantidad total de visitas y escaneos de estudiantes.

---

### Requirement: Panel Institucional y Métricas Globales para Administradores
El sistema DEBE (SHALL) restringir y presentar al rol `ADMIN` una panorámica institucional completa que consolide el crecimiento de usuarios, la actividad docente global, el volumen evaluativo y la cobertura del motor de conocimientos RAG.

#### Scenario: Administrador consulta métricas globales del sistema
- **WHEN** un usuario autenticado con rol `ADMIN` ingresa a `/admin/metricas`
- **THEN** el sistema entrega la nómina consolidada de usuarios por rol (estudiantes, docentes activos, autorizados pendientes y administradores), el total global de asignaturas, evaluaciones publicadas y visitas institucionales.

#### Scenario: Usuario no administrador intenta acceder a métricas globales
- **WHEN** una petición solicita el endpoint `/api/admin/metricas` sin contar con rol `ADMIN`
- **THEN** el sistema deniega el acceso retornando un código de estado `403 Forbidden` con un mensaje descriptivo.

#### Scenario: Auditoría de docentes activos y adopción institucional de IA
- **WHEN** el administrador visualiza la sección de actividad académica institucional
- **THEN** el sistema lista los docentes con sus cursos y evaluaciones creadas, y presenta el porcentaje de adopción institucional de IA junto al conteo de fragmentos vectoriales almacenados en `tabla_vector`.
