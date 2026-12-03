---
module: evaluation-lifecycle
subsystem: academic-management
version: 1.0.0
status: stable
owner_agent_role: feature-developer
criticality: high
dependencies:
  - backend/dev/schema.sql#tabla_evaluacion
  - backend/dev/schema.sql#tabla_acceso
  - backend/dev/rls_policies.sql
  - openspec/specs/academic-courses/spec.md
  - openspec/specs/auth-access/spec.md
---

# Capacidad: Ciclo de Vida y Gestión de Evaluaciones (evaluation-lifecycle)

## Purpose
Gestionar el ciclo de vida, estados de visibilidad, identificación unívoca para acceso rápido (Slug/QR), auditoría de accesos estudiantiles y reglas de autorización para las evaluaciones académicas dentro de los cursos de SmartEval.

---

## 1. Bounded Context y Límites de Responsabilidad

### Responsabilidades Primarias
- Administrar el ciclo de creación, edición y eliminación de evaluaciones vinculadas a un curso (`ref_curso`) y a un gestor creador (`ref_gestor`).
- Tipificar la evaluación según su categoría pedagógica (`PRUEBA`, `LABORATORIO`, `TAREA`, `PROYECTO`, `QUIZ`, `OTRO`).
- Controlar la máquina de estados de visibilidad de la evaluación (`OCULTO` vs. `VISIBLE`).
- Generar identificadores únicos UUID v4 (`slug_url`) para habilitar el acceso directo y la resolución de códigos QR con `?src=qr` en `/e/[id]`.
- Orquestar la publicación coordinada y aplicar la **guarda de dependencia de visibilidad**: ningún archivo adjunto puede hacerse visible si la evaluación contenedora permanece en estado `OCULTO`.
- Ejecutar la **Cascada Just-In-Time (JIT)** (`processScheduledFiles` en `e/[id].astro`, `/api/notificaciones/cron-scheduled` y `NotificationService.triggerScheduledCheck`) para auto-promover a `VISIBLE` evaluaciones `OCULTO` cuando vence la `fecha_disponibilidad` de un archivo `PROGRAMADO`.
- Despachar eventos de notificación en tiempo real (`EVALUACION_INICIADA`) ante la transición de `OCULTO` a `VISIBLE`.
- Proteger el acceso a través de [`EvaluationAccessGuard`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/evaluaciones/EvaluationAccessGuard.tsx), verificando si el curso es público, si el estudiante figura en `tabla_control_acceso` o si el usuario es docente titular, gestor (`tabla_gestor_curso`) o `ADMIN`.
- Registrar de forma no bloqueante cada acceso estudiantil en `tabla_acceso` únicamente cuando `evaluacion.estado === 'VISIBLE'` (distinguiendo `QR_SCAN` vía `?src=qr` y `DIRECT_LINK`) y auto-suscribir al estudiante en `tabla_suscripcion`.

### Fuera de Alcance (Non-Goals)
- No gestiona el contenido interno ni la manipulación de bloques pedagógicos de rúbricas o pautas (responsabilidad de `template-builder`).
- No maneja la subida física de archivos binarios a buckets de Supabase Storage (responsabilidad de `file-management`).
- No genera propuestas de ítems ni ejecuta inferencias con modelos LLM (responsabilidad de `ai-material-generation`).
- No administra la matrícula ni el equipo docente del curso contenedor (responsabilidad de `academic-courses`).

---

## 2. Contratos de Datos e Interfaces

### Tipos de Dominio (TypeScript)
```typescript
export type TipoEvaluacion = 'PRUEBA' | 'LABORATORIO' | 'TAREA' | 'PROYECTO' | 'QUIZ' | 'OTRO';
export type EstadoEvaluacion = 'OCULTO' | 'VISIBLE';
export type TipoAcceso = 'QR_SCAN' | 'DIRECT_LINK';

export interface Evaluacion {
    id: string; // UUID v4
    ref_curso: string;
    ref_gestor: string;
    titulo: string;
    tipo: TipoEvaluacion;
    slug_url: string;
    estado: EstadoEvaluacion;
    created_at: string;
    updated_at: string;
    gestor?: Usuario;
    curso?: Curso;
    archivos_count?: number;
}

export interface CreateEvaluationDTO {
    titulo: string;
    tipo: TipoEvaluacion;
    ref_curso: string;
    ref_gestor: string;
    slug_url?: string;
    estado?: EstadoEvaluacion;
}

export interface UpdateEvaluationDTO {
    titulo?: string;
    tipo?: TipoEvaluacion;
    estado?: EstadoEvaluacion;
    slug_url?: string;
    motivo?: 'DOCENTE_MANUAL' | 'REVELACION_PROGRAMADA';
}

export interface RecentEvaluationItem {
    evaluacion: Evaluacion;
    ultimo_acceso: string;
    tipo_acceso: TipoAcceso;
    total_accesos?: number;
}
```

### Contratos de Persistencia (PostgreSQL / Supabase)
- **`public.tabla_evaluacion`:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`.
  - `ref_curso UUID NOT NULL REFERENCES public.tabla_curso(id) ON DELETE CASCADE`.
  - `ref_gestor UUID NOT NULL REFERENCES public.tabla_usuario(id) ON DELETE CASCADE`.
  - `titulo VARCHAR(255) NOT NULL`.
  - `tipo public.tipo_evaluacion NOT NULL`.
  - `slug_url VARCHAR(100) NOT NULL UNIQUE`.
  - `estado public.estado_evaluacion NOT NULL DEFAULT 'OCULTO'`.
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
  - `INDEX idx_evaluacion_curso_estado (ref_curso, estado)`.
- **`public.tabla_acceso`:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`.
  - `ref_evaluacion UUID NOT NULL REFERENCES public.tabla_evaluacion(id) ON DELETE CASCADE`.
  - `ref_usuario UUID REFERENCES public.tabla_usuario(id) ON DELETE CASCADE`.
  - `tipo_acceso public.tipo_acceso NOT NULL DEFAULT 'QR_SCAN'`.
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.

### Funciones RPC de Seguridad (SECURITY DEFINER)
- `public.fn_puede_gestionar_evaluacion(p_eval_id UUID, p_user_id UUID) RETURNS BOOLEAN`:
  Verifica si el usuario es `ADMIN`, el creador directo (`ref_gestor`), el docente titular del curso o un co-docente/ayudante registrado en `tabla_gestor_curso`.
- `public.fn_puede_estudiante_acceder_evaluacion(p_eval_id UUID, p_correo TEXT) RETURNS BOOLEAN`:
  Resuelve el curso de la evaluación y comprueba si es público o si el correo figura en `tabla_control_acceso`.

---

## 3. Invariantes Críticas del Sistema

> [!IMPORTANT]
> Las siguientes reglas de negocio garantizan la seguridad y consistencia en el ciclo de vida de las evaluaciones:

- **INV-EVAL-01 (Estado Inicial y Creación Explícita):** Toda evaluación creada sin estado explícito se instancia en estado `OCULTO` por defecto; sin embargo, `CreateEvalModal` permite seleccionar `VISIBLE` explícitamente al crear (sin disparar `EVALUACION_INICIADA` en la creación inicial).
- **INV-EVAL-02 (Unicidad y Resistencia de Slug URL):** El atributo `slug_url` es estrictamente único (`UNIQUE`) y se inicializa con un identificador UUID v4 generado mediante `crypto.randomUUID()` para garantizar que los códigos QR con `?src=qr` en `/e/[id]` no colisionen jamás.
- **INV-EVAL-03 (Guarda de Dependencia de Visibilidad Padre-Hijo):** Un archivo dependiente (`tabla_archivo`) **no puede** promoverse a estado `VISIBLE` si la evaluación a la que pertenece se encuentra en estado `OCULTO`. Para publicar un archivo, la evaluación debe estar visible previamente o publicarse coordinadamente mediante `EvaluationService.publishEvaluationWithFile`.
- **INV-EVAL-04 (Despacho Idempotente de Alerta de Publicación):** La notificación `EVALUACION_INICIADA` solo se dispara cuando la evaluación transiciona de un estado no visible (`OCULTO`) a `VISIBLE`. Si la evaluación ya se encontraba visible y se actualizan otros metadatos, no se despacha ninguna notificación duplicada.
- **INV-EVAL-05 (Registro No Bloqueante de Acceso y Auto-Suscripción):** Cuando un estudiante accede a la vista de una evaluación, el registro en `tabla_acceso` y la suscripción en `tabla_suscripcion` se ejecutan de forma desacoplada y asíncrona; cualquier fallo transitorio en estas inserciones no debe interrumpir la carga del material para el alumno.
- **INV-EVAL-06 (Integridad Referencial en Cascada):** Si se elimina un curso, todas sus evaluaciones asociadas se eliminan en cascada (`ON DELETE CASCADE`), arrastrando a su vez los registros de acceso e inscripciones.

---

## 4. Diagramas de Flujo y Estados

### Máquina de Estados de la Evaluación
```mermaid
stateDiagram-v2
    [*] --> OCULTO: Creación inicial (default)
    OCULTO --> VISIBLE: Docente publica evaluación (setEvaluationVisibility)\n[Despacha EVALUACION_INICIADA]
    VISIBLE --> OCULTO: Docente oculta evaluación\n[Los archivos quedan inaccesibles para alumnos]
    VISIBLE --> [*]: Eliminación de evaluación (deleteEvaluation)
    OCULTO --> [*]: Eliminación de evaluación (deleteEvaluation)
```

### Flujo de Publicación Coordinada (Guarda de Dependencia)
```mermaid
flowchart TD
    Start["Docente solicita publicar archivo específico"] --> CheckParent["Consultar estado de la evaluación padre"]
    CheckParent --> IsEvalVisible{"¿Evaluación está en estado VISIBLE?"}
    IsEvalVisible -- "Sí" --> UpdateFile["FileService.updateFile(estado = VISIBLE)"]
    IsEvalVisible -- "No (OCULTO)" --> BlockDirect["Rechazar actualización directa del archivo\n(Error: Evaluación en estado OCULTO)"]
    BlockDirect --> SuggestCoordinated["Ejecutar publishEvaluationWithFile:\n1. Promover Evaluación a VISIBLE\n2. Promover Archivo a VISIBLE"]
    SuggestCoordinated --> UpdateFile
    UpdateFile --> Finish["Archivo y Evaluación publicados exitosamente"]
```

---

## Requirements

### Requirement: Creación de Evaluaciones y Estado Inicial Configurable
El sistema DEBE (SHALL) permitir a los docentes registrar nuevas evaluaciones dentro de sus asignaturas, asignando `OCULTO` por defecto si no se especifica estado, y permitiendo la creación explícita como `VISIBLE` desde `CreateEvalModal` sin emitir alertas duplicadas.

#### Scenario: Creación exitosa de evaluación con estado por defecto
- **WHEN** un docente envía título, tipo de evaluación, identificador de curso y su propio identificador de gestor sin estado explícito
- **THEN** el sistema registra la evaluación en `tabla_evaluacion` con estado `OCULTO` y genera su `slug_url` UUID v4 unívoco.

#### Scenario: Creación explícita de evaluación en estado VISIBLE
- **WHEN** un docente selecciona el estado `VISIBLE` directamente al crear una evaluación en `CreateEvalModal`
- **THEN** el sistema persiste la evaluación como `VISIBLE` en `tabla_evaluacion` sin despachar la notificación `EVALUACION_INICIADA`.

#### Scenario: Rechazo por título vacío
- **WHEN** se intenta crear una evaluación con un título en blanco o compuesto solo de espacios
- **THEN** la operación es rechazada con un error explicativo antes de consultar la base de datos.

---

### Requirement: Generación de Identificador Único y Códigos QR de Evaluación
El sistema DEBE (SHALL) asegurar que cada evaluación cuente con un `slug_url` UUID v4 persistente y único para resolver `/e/[id]`, estampando `?src=qr` en los códigos QR generados para distinguir escaneos de enlaces directos (`BUG-02`).

#### Scenario: Consulta de evaluación por identificador o slug
- **WHEN** una petición cliente o escaneo QR accede a `/e/[id]` e invoca `EvaluationService.getEvaluationById` o `getEvaluationBySlug`
- **THEN** el sistema resuelve la evaluación correspondiente junto a los datos del curso.

#### Scenario: Generación de QR de evaluación con parámetro de origen
- **WHEN** el docente abre `EvaluationQrModal` (o los modales/vistas de archivo que generan QR de evaluación)
- **THEN** la URL codificada en el QR incluye `?src=qr` (`/e/[id]?src=qr`), mientras que el botón "Copiar enlace" conserva la URL sin `?src=qr`.

---

### Requirement: Transición de Visibilidad y Despacho Idempotente de Alertas
El sistema DEBE (SHALL) controlar el cambio de estado de visibilidad y despachar la notificación `EVALUACION_INICIADA` únicamente cuando la evaluación pase efectivamente de `OCULTO` a `VISIBLE`.

#### Scenario: Publicación por primera vez de una evaluación oculta
- **WHEN** el docente cambia el estado de una evaluación de `OCULTO` a `VISIBLE` mediante `setEvaluationVisibility`
- **THEN** el estado se actualiza en base de datos y se despacha el evento `EVALUACION_INICIADA` a los estudiantes del curso.

#### Scenario: Actualización de metadatos de evaluación ya visible
- **WHEN** se actualizan campos de una evaluación que ya se encontraba en estado `VISIBLE`
- **THEN** se guardan los cambios pero no se despacha ninguna notificación duplicada a los estudiantes.

---

### Requirement: Publicación Coordinada de Evaluación y Archivos Dependientes
El sistema DEBE (SHALL) aplicar la guarda de dependencia que prohíbe archivos visibles en evaluaciones ocultas, proveyendo un mecanismo atómico para publicar ambos en secuencia.

#### Scenario: Intento de publicar un archivo en evaluación oculta
- **WHEN** se intenta actualizar directamente un archivo a estado `VISIBLE` cuando su evaluación asociada está en `OCULTO`
- **THEN** la operación es bloqueada lanzando una excepción por incumplimiento de la guarda de dependencia.

#### Scenario: Publicación coordinada mediante publishEvaluationWithFile
- **WHEN** el docente invoca `publishEvaluationWithFile` para un archivo y evaluación específicos
- **THEN** el sistema promueve primero la evaluación a `VISIBLE` y luego actualiza el archivo a `VISIBLE`, completando la operación exitosamente.

---

### Requirement: Cascada Just-In-Time (JIT) para Archivos Programados
El sistema DEBE (SHALL) evaluar y revelar automáticamente los archivos `PROGRAMADO` cuya `fecha_disponibilidad` haya vencido, promoviendo en cascada la evaluación contenedora de `OCULTO` a `VISIBLE` mediante `NotificationDispatcherService.processScheduledFiles`.

#### Scenario: Revelación JIT al ingresar a evaluación oculta con archivo vencido
- **WHEN** un usuario accede en SSR a `/e/[id]` mientras la evaluación está en `OCULTO` y existe un archivo `PROGRAMADO` vencido
- **THEN** `e/[id].astro` invoca `processScheduledFiles()`, que promueve la evaluación a `VISIBLE` (con motivo `'REVELACION_PROGRAMADA'`), revela el archivo y recarga la evaluación actualizada.

#### Scenario: Verificación en segundo plano vía endpoint cron-scheduled
- **WHEN** `NotificationService.triggerScheduledCheck()` o un cron externo invoca `/api/notificaciones/cron-scheduled`
- **THEN** el endpoint ejecuta `processScheduledFiles()` retornando el conteo de archivos y evaluaciones reveladas.

---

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

---

### Requirement: Registro de Acceso y Auto-Suscripción de Alumnos
El sistema DEBE (SHALL) auditar los ingresos estudiantiles a la evaluación distinguiendo la procedencia del acceso y suscribir automáticamente al alumno para recibir alertas posteriores.

#### Scenario: Acceso mediante escáner QR
- **WHEN** un estudiante ingresa a la evaluación con el parámetro `?src=qr`
- **THEN** el sistema inserta un registro en `tabla_acceso` con `tipo_acceso = 'QR_SCAN'` y suscribe al estudiante en `tabla_suscripcion`.

#### Scenario: Acceso mediante enlace directo
- **WHEN** un estudiante ingresa a la evaluación sin parámetros de QR
- **THEN** el sistema registra el acceso con `tipo_acceso = 'DIRECT_LINK'`.

---

### Requirement: Autorización de Gestión basada en RLS
El sistema DEBE (SHALL) hacer cumplir las políticas RLS en `tabla_evaluacion` (mediante subconsultas inline de membresía y rol) y la función `fn_puede_gestionar_evaluacion` para asegurar que solo el titular, gestores autorizados o administradores gestionen evaluaciones.

#### Scenario: Gestor autorizado actualiza evaluación
- **WHEN** un co-docente o ayudante registrado en `tabla_gestor_curso` actualiza una evaluación
- **THEN** las políticas RLS sobre `tabla_evaluacion` validan su pertenencia al equipo docente del curso y autorizan la actualización.

---

### Requirement: Creación Rápida desde Estado Vacío de Evaluaciones
La tabla de evaluaciones del curso DEBE (SHALL) proveer un disparador interactivo en su mensaje de estado vacío que permita a docentes, administradores y ayudantes autorizados abrir el modal de creación de evaluación (`BUG-06`).

#### Scenario: Disparo de creación desde mensaje de tabla vacía
- **WHEN** un docente, co-docente, ayudante (`ESTUDIANTE` gestor) o administrador visualiza `EvaluationsTable` sin evaluaciones creadas
- **THEN** el componente de estado vacío presenta una llamada a la acción interactiva que abre el modal de creación de evaluación.

### Requirement: Paginación en Vistas y Repositorios de Evaluación
El sistema DEBE (SHALL) proveer navegación paginada en la tabla docente de evaluaciones y en las vistas de acceso estudiantil para prevenir desbordes de scroll y mantener la estabilidad de los controles de navegación.

#### Scenario: Paginación en tabla docente de evaluaciones
- **WHEN** un docente o gestor visualiza la nómina de evaluaciones del curso en `/docente/curso/[id_curso]/evaluaciones`
- **THEN** la tabla segmenta los registros a 10 evaluaciones por página, integrando controles accesibles en el `TableFooter` que permiten navegar sin desplazamientos de scroll.

#### Scenario: Paginación de tarjetas de acceso rápido para estudiantes
- **WHEN** un estudiante ingresa a su portal `/estudiante` con evaluaciones recientes
- **THEN** las tarjetas de acceso rápido se paginan a 4 elementos por página utilizando `ListPagination` con resumen cuantitativo.

#### Scenario: Paginación de evaluaciones en detalle de asignatura estudiantil
- **WHEN** un estudiante consulta las evaluaciones de una asignatura en `/estudiante/curso/[id]`
- **THEN** el listado segmenta las evaluaciones a 5 tarjetas por página con controles desacoplados y dimensiones táctiles accesibles.

#### Scenario: Paginación de recursos complementarios en vista de evaluación
- **WHEN** un estudiante accede al repositorio digital `/e/[id]` con múltiples archivos secundarios
- **THEN** la sección de materiales complementarios y de apoyo pagina a 5 tarjetas por página, preservando las Hero Cards principales intactas en la cabecera.

### Requirement: Filtrado y Búsqueda en Vistas Estudiantiles de Evaluación
El sistema DEBE (SHALL) proveer búsqueda de texto y filtrado por tipo de evaluación (`PRUEBA`, `LABORATORIO`, `TAREA`, `PROYECTO`, `QUIZ`, `OTRO`) tanto en el historial de acceso rápido (`RecentEvaluationsList.tsx`) como en el detalle de asignatura estudiantil (`StudentCourseDetailView.tsx`), reiniciando la paginación a la página 1 ante cualquier cambio de criterio.

#### Scenario: Búsqueda y filtro por tipo en RecentEvaluationsList
- **WHEN** un estudiante ingresa texto en el buscador (coincidente con título de evaluación, nombre o código de curso) o selecciona un `TipoEvaluacion` en `RecentEvaluationsList.tsx`
- **THEN** el sistema filtra `visibleRecentItems` aplicando ambos criterios en conjunto y reinicia `usePagination` a la página 1 manteniendo el límite de 4 tarjetas por página.

#### Scenario: Búsqueda y filtro por tipo en StudentCourseDetailView
- **WHEN** un estudiante busca por título de evaluación o selecciona un `TipoEvaluacion` en `StudentCourseDetailView.tsx`
- **THEN** el sistema filtra `visibleEvaluaciones` manteniendo exclusivamente las evaluaciones `VISIBLE` que cumplen ambos criterios y reinicia `usePagination` a la página 1 con 5 tarjetas por página.

#### Scenario: Estado vacío por filtros sin resultados en vistas de evaluación
- **WHEN** existen evaluaciones visibles cargadas pero la combinación de búsqueda y filtro por tipo no arroja coincidencias
- **THEN** la vista muestra un estado vacío contextual diferenciándolo de la ausencia total de evaluaciones y ofrece un botón para restablecer los filtros a su estado inicial.

## 5. Hallazgos de Auditoría y Deuda Técnica (Audit Log)

- [ ] **DEBT-EVAL-01 (Estados de Evaluación Limitados):** El enumerado `estado_evaluacion` solo contempla `OCULTO` y `VISIBLE`. Se recomienda planificar una migración para soportar estados formales de ciclo académico como `EN_PROGRESO`, `FINALIZADA` y `CERRADA`.
- [ ] **DEBT-EVAL-02 (Fechas Límite en Entidad Evaluación):** Actualmente, las restricciones horarias y fechas de vencimiento están modeladas en `tabla_archivo` (`fecha_disponibilidad`). Se sugiere incorporar columnas nativas `fecha_inicio` y `fecha_cierre` directamente en `tabla_evaluacion` para simplificar la gestión temporal global.
- [ ] **DEBT-EVAL-03 (Consultas de Conteo Relacional):** `EvaluationService.getEvaluationsByCourse` recupera el conteo de archivos mediante la sintaxis de join de Supabase (`archivos(count)`). Aunque es eficiente, debe monitorearse el rendimiento si las evaluaciones acumulan decenas de versiones de archivos.

---

## 6. Mapeo de Código Fuente (Code Map)

- **Servicios de Evaluación y Notificación:**
  - [`frontend/src/services/academic/EvaluationService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/academic/EvaluationService.ts): CRUD de evaluaciones, UUID `slug_url`, control de visibilidad y publicación coordinada.
  - [`frontend/src/services/academic/FileService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/academic/FileService.ts): Implementación de la guarda de visibilidad padre-hijo.
  - [`frontend/src/services/academic/StudentService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/academic/StudentService.ts): Registro de acceso (`recordAccess`) y auto-suscripción.
  - [`frontend/src/services/notifications/NotificationDispatcherService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/notifications/NotificationDispatcherService.ts): Cascada JIT `processScheduledFiles` y despacho de eventos.
  - [`frontend/src/services/notifications/NotificationService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/notifications/NotificationService.ts): Disparador cliente `triggerScheduledCheck()`.
- **Componentes de Interfaz y Hooks:**
  - [`frontend/src/components/evaluaciones/CreateEvalModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/evaluaciones/CreateEvalModal.tsx): Modal docente para creación de evaluaciones (soporta `OCULTO` y `VISIBLE`).
  - [`frontend/src/components/evaluaciones/EditEvalModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/evaluaciones/EditEvalModal.tsx): Modal para editar título, tipo, visibilidad y eliminar evaluaciones.
  - [`frontend/src/components/evaluaciones/EvaluationsTable.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/evaluaciones/EvaluationsTable.tsx): Grilla docente paginada de evaluaciones con acciones rápidas.
  - [`frontend/src/components/evaluaciones/EvaluationAccessGuard.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/evaluaciones/EvaluationAccessGuard.tsx): Guardián de vista para estudiantes/gestores con control de estados y descarga de material.
  - [`frontend/src/components/evaluaciones/EvaluationQrModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/evaluaciones/EvaluationQrModal.tsx): Modal de código QR y modo proyección en aula para evaluaciones.
  - [`frontend/src/components/evaluaciones/EvaluationVisibilityPromptModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/evaluaciones/EvaluationVisibilityPromptModal.tsx): Prompt de publicación coordinada cuando la evaluación está oculta.
  - [`frontend/src/components/evaluaciones/EvaluacionInicioView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/evaluaciones/EvaluacionInicioView.tsx): Tablero de inicio de la evaluación con Hero Cards y recursos de apoyo.
  - [`frontend/src/components/evaluaciones/HeroFileCard.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/evaluaciones/HeroFileCard.tsx): Tarjeta destacada de Documento o Instrumento Oficial.
  - [`frontend/src/components/evaluaciones/RecentEvaluationsList.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/evaluaciones/RecentEvaluationsList.tsx): Historial de evaluaciones recientes para el estudiante.
  - [`frontend/src/components/archivos/useFilesTable.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/archivos/useFilesTable.ts): Hook de gestión de tabla de archivos y publicación coordinada.
- **Páginas y Endpoints SSR:**
  - [`frontend/src/pages/e/[id].astro`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/e/[id].astro): Acceso público o directo vía código QR / enlace con Cascada JIT.
  - [`frontend/src/pages/api/archivos/[id].ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/api/archivos/[id].ts): Proxy BFF de descarga y visualización de archivos de evaluación.
  - [`frontend/src/pages/api/notificaciones/cron-scheduled.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/api/notificaciones/cron-scheduled.ts): Endpoint `GET`/`POST` para procesar archivos programados vencidos.
  - `/docente/curso/[id_curso]/evaluaciones`: Vista docente del repositorio de evaluaciones del curso.
  - `/docente/curso/[id_curso]/evaluacion/[id_evaluacion]`: Detalle y administración de una evaluación específica.
- **Base de Datos y Seguridad:**
  - [`backend/dev/schema.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/schema.sql): `tabla_evaluacion`, `tabla_acceso`, enums `tipo_evaluacion`, `estado_evaluacion`, `tipo_acceso`.
  - [`backend/dev/rls_policies.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/rls_policies.sql): Políticas RLS inline de `tabla_evaluacion`, políticas de `tabla_acceso` y función `fn_puede_gestionar_evaluacion`.
- **Pruebas Automatizadas:**
  - [`frontend/src/test/EvaluationService.test.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/test/EvaluationService.test.ts): Pruebas de estado por defecto, despachos de eventos y guardas de dependencia coordinadas.
