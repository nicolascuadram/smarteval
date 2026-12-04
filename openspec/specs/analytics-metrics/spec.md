---
module: analytics-metrics
subsystem: analytics-and-reporting
version: 1.1.0
status: stable
owner_agent_role: feature-developer
criticality: high
dependencies:
  - backend/dev/schema.sql#tabla_curso
  - backend/dev/schema.sql#tabla_evaluacion
  - backend/dev/schema.sql#tabla_archivo
  - backend/dev/schema.sql#tabla_acceso
  - backend/dev/schema.sql#tabla_vector
  - openspec/specs/auth-access/spec.md
---

# Capacidad: Centro Analítico y Métricas (analytics-metrics)

## Purpose
Proveer un centro analítico que consolide métricas de uso, adopción tecnológica e interacción estudiantil en la plataforma SmartEval, ofreciendo dashboards diferenciados para docentes (enfocados en sus cursos y evaluaciones) y administradores (gobernanza y métricas globales).

---

## 1. Contratos de API y DTOs

### Endpoints BFF (Astro SSR API Routes)
- **`GET /api/docente/metricas?cursoId=<uuid|todos>`:**
  - Requiere autenticación (`401` si no hay sesión) y rol `DOCENTE` o `ADMIN` (`403` si `ESTUDIANTE`, según `SEC-02`).
  - Valida que `cursoId` (si se especifica y es distinto de `'todos'`) pertenezca a los cursos del usuario como titular o gestor (`403` si no tiene permisos).
  - Nota de portal: la vista `/docente/metricas` utiliza `DocenteLayout.astro`, restringido exclusivamente al rol `DOCENTE` (portales `/admin` y `/docente` separados).
- **`GET /api/admin/metricas`:**
  - Requiere autenticación (`401` si no hay sesión) y rol `ADMIN` (`403` en caso contrario).

### Contratos de Datos (TypeScript)
```typescript
export interface DocenteKPIs {
    totalCursos: number;
    totalEvaluaciones: number;
    totalMateriales: number;
    totalAccesos: number;
    totalEstudiantesEnrolados: number; // 0 en cursos públicos sin lista blanca
}

export interface OrigenDocumentosStats {
    ia: number;
    plantilla: number;
    subido: number;
    manuales: number; // origen_documento = 'MANUAL' (enlaces externos)
    porcentajeIA: number;
    porcentajePlantilla: number;
    porcentajeSubido: number;
    porcentajeManuales: number;
}

export interface VisibilidadStats {
    visibles: number;
    ocultos: number;
    programados: number; // Conteo por estado_visibilidad === 'PROGRAMADO' (sin evaluación JIT)
}

export interface AccesosStats {
    total: number;
    qrScan: number;
    directLink: number;
    estudiantesIdentificados: number;
    estudiantesAnonimos: number;
}

export interface EvaluacionRankingItem {
    id: string;
    titulo: string;
    cursoNombre: string;
    tipo: string;
    totalAccesos: number;
    qrAccesos: number;
}

export interface DocenteMetricsDTO {
    kpis: DocenteKPIs;
    origenes: OrigenDocumentosStats;
    visibilidad: VisibilidadStats;
    accesos: AccesosStats;
    rankingEvaluaciones: EvaluacionRankingItem[]; // Top 5 (.slice(0, 5))
    cursosDisponibles: { id: string; nombre: string; codigo: string }[];
}

export interface AdminKPIs {
    totalUsuarios: number;
    totalEstudiantes: number;
    totalDocentesActivos: number;
    totalDocentesPendientes: number;
    totalAdministradores: number;
    totalCursos: number;
    totalEvaluaciones: number; // Todas las evaluaciones creadas (visibles + ocultas)
    totalMateriales: number;
    totalAccesosGlobales: number;
    totalFragmentosVectoriales: number;
}

export interface TopDocenteItem {
    id: string;
    nombreCompleto: string;
    correo: string;
    cursosCount: number;
    evaluacionesCount: number;
    materialesCount: number;
}

export interface AdminMetricsDTO {
    kpis: AdminKPIs;
    origenesGlobales: OrigenDocumentosStats;
    accesosGlobales: AccesosStats;
    topDocentes: TopDocenteItem[]; // Top 5 (.slice(0, 5))
}
```

---

## Requirements

### Requirement: Consolidación y Autorización de Métricas Docentes por Curso
El sistema DEBE (SHALL) restringir `GET /api/docente/metricas` a roles `DOCENTE` o `ADMIN` (`SEC-02`) y calcular KPIs agregados o filtrados por `?cursoId` sobre los cursos donde el usuario es titular o colaborador, presentando onboarding en estado vacío (`UX-05`).

#### Scenario: Docente consulta métricas de todas sus asignaturas
- **WHEN** un docente autenticado accede a `/docente/metricas` sin seleccionar un curso específico
- **THEN** `/api/docente/metricas` retorna `DocenteMetricsDTO` con KPIs consolidados de todos sus cursos titulares y colaboraciones (`totalEstudiantesEnrolados` es `0` para cursos públicos sin lista blanca).

#### Scenario: Docente filtra métricas por una asignatura específica
- **WHEN** el docente selecciona un curso en el selector y envía `?cursoId=<uuid>`
- **THEN** el sistema recalcula los indicadores exclusivamente para dicho curso (o retorna `403` si el curso no pertenece al usuario).

#### Scenario: Usuario no autenticado o estudiante intenta consultar métricas docentes
- **WHEN** una petición sin sesión o con rol `ESTUDIANTE` solicita `/api/docente/metricas`
- **THEN** el endpoint deniega el acceso retornando `401 Unauthorized` o `403 Forbidden` respectivamente (`SEC-02`), y `DocenteLayout.astro` mantiene el portal `/docente` restringido a `DOCENTE`.

#### Scenario: Docente sin cursos asignados consulta panel de métricas
- **WHEN** un docente recién incorporado sin asignaturas creadas accede a `/docente/metricas`
- **THEN** `DocenteMetricsView` presenta los indicadores en cero junto a mensajes de onboarding y un llamado a la acción invitando a crear su primer curso y evaluaciones (`UX-05`).

---

### Requirement: Desglose de Origen y Visibilidad de Documentos
El sistema DEBE (SHALL) clasificar los archivos en `IA`, `PLANTILLA`, `SUBIDO` (multi-formato) y `MANUAL` (`manuales`, enlaces externos) para que los porcentajes sumen 100% (`BUG-07`), junto a su estado en `tabla_archivo` (`VISIBLE`, `OCULTO`, `PROGRAMADO`).

#### Scenario: Cuantificación de adopción de herramientas de autoría incluyendo enlaces manuales
- **WHEN** el docente o administrador visualiza el desglose de origen de documentos
- **THEN** el sistema computa cantidades y porcentajes para `IA`, `PLANTILLA`, `SUBIDO` (cualquier formato subido) y `manuales` (`origen_documento = 'MANUAL'`) sobre el total de materiales (`BUG-07`).

#### Scenario: Balance de visibilidad y archivos programados
- **WHEN** el docente examina el estado de sus recursos académicos
- **THEN** el sistema reporta la distribución directa de `estado_visibilidad` en `VISIBLE`, `OCULTO` y `PROGRAMADO` (sin evaluar vencimiento JIT en la consulta analítica).

---

### Requirement: Monitoreo de Interacción y Ranking Top 5 de Evaluaciones
El sistema DEBE (SHALL) contrastar escaneos QR (`QR_SCAN`) frente a accesos por enlace directo (`DIRECT_LINK`) y listar el Top 5 de evaluaciones más visitadas.

#### Scenario: Visualización de interacciones QR y accesos directos
- **WHEN** el docente consulta la sección de accesos de su dashboard
- **THEN** el sistema desglosa el total de `tabla_acceso` en `qrScan` y `directLink`, además de calcular en el DTO `estudiantesIdentificados` y `estudiantesAnonimos`.

#### Scenario: Ranking Top 5 de evaluaciones más consultadas
- **WHEN** se visualiza el ranking de actividad por evaluación en `DocenteMetricsView`
- **THEN** el sistema lista hasta un máximo de 5 evaluaciones (`.slice(0, 5)`) ordenadas descendentemente por `totalAccesos`.

---

### Requirement: Panel Institucional y Métricas Globales para Administradores
El sistema DEBE (SHALL) restringir `/api/admin/metricas` al rol `ADMIN`, consolidando usuarios por rol, todas las evaluaciones creadas (`"Instrumentos creados"`, `BUG-07`), canales QR vs Directo, Top 5 docentes y fragmentos en `tabla_vector`.

#### Scenario: Administrador consulta métricas globales del sistema
- **WHEN** un usuario autenticado con rol `ADMIN` ingresa a `/admin/metricas`
- **THEN** `AdminMetricsView` presenta usuarios por rol, cursos, el total global de evaluaciones creadas (visibles y ocultas, bajo la etiqueta `"Instrumentos creados"`), `Canal QR Global` vs `Canal Directo` y vectores en `tabla_vector`.

#### Scenario: Usuario no administrador intenta acceder a métricas globales
- **WHEN** una petición solicita `/api/admin/metricas` sin sesión (`401`) o sin rol `ADMIN` (`403`)
- **THEN** el sistema deniega el acceso retornando el código HTTP correspondiente.

#### Scenario: Auditoría Top 5 de docentes activos y adopción institucional de IA
- **WHEN** el administrador visualiza la sección de actividad académica institucional
- **THEN** el sistema lista el Top 5 de docentes con `cursosCount`, `evaluacionesCount` y `materialesCount`, junto al desglose global de orígenes incluyendo `manuales`.

---

## 2. Mapeo de Código Fuente (Code Map)

- **Endpoints API:**
  - [`frontend/src/pages/api/docente/metricas.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/api/docente/metricas.ts): Endpoint analítico docente (`SEC-02`, `?cursoId`, `BUG-07` categoría `manuales`, Top 5).
  - [`frontend/src/pages/api/admin/metricas.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/api/admin/metricas.ts): Endpoint analítico institucional (`ADMIN`, todas las evaluaciones, `manuales`, Top 5 docentes).
- **Servicios:**
  - [`frontend/src/services/metrics/MetricsService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/metrics/MetricsService.ts): Cliente de consumo para `/api/docente/metricas` y `/api/admin/metricas`.
- **Componentes de Interfaz:**
  - [`frontend/src/components/metricas/DocenteMetricsView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/metricas/DocenteMetricsView.tsx): Dashboard analítico docente con selector de curso, onboarding en estado vacío (`UX-05`) y Top 5 evaluaciones.
  - [`frontend/src/components/metricas/AdminMetricsView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/metricas/AdminMetricsView.tsx): Dashboard institucional con KPI `"Instrumentos creados"`, `Canal QR Global` vs `Canal Directo` y Top 5 docentes.
- **Páginas y Layouts:**
  - [`frontend/src/pages/docente/metricas/index.astro`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/docente/metricas/index.astro) y [`frontend/src/layouts/DocenteLayout.astro`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/layouts/DocenteLayout.astro) (restringido a `DOCENTE`).
  - [`frontend/src/pages/admin/metricas/index.astro`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/admin/metricas/index.astro) y [`frontend/src/layouts/AdminLayout.astro`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/layouts/AdminLayout.astro) (restringido a `ADMIN`).
- **Pruebas Automatizadas:**
  - [`frontend/src/test/MetricsService.test.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/test/MetricsService.test.ts): Pruebas unitarias de `MetricsService`.
