# Proposal: Módulo de Métricas y Analítica Administrativa

## Why

SmartEval carece de un centro analítico que consolide la actividad académica y la gobernanza de la plataforma. Los docentes no poseen visibilidad sobre la adopción de herramientas de autoría (IA, plantillas o carga manual), el estado de sus materiales ni el nivel de interacción y escaneos QR de los estudiantes en sus evaluaciones. Paralelamente, los administradores no cuentan con indicadores institucionales consolidados sobre el crecimiento de usuarios, la actividad docente global y el volumen del conocimiento indexado. Este módulo introduce paneles de analítica diferenciados por rol respaldados en el esquema de datos de PostgreSQL.

## What Changes

- **Nueva Capacidad Analítica (`analytics-metrics`):** Se formaliza el subsistema de métricas para la agregación, cómputo y presentación de datos analíticos institucionales y docentes.
- **Servicio y Endpoints Analíticos Seguros:**
  - `GET /api/docente/metricas`: Endpoint que agrega la información analítica de los cursos del docente en sesión (KPIs, desglose de autoría documental, visibilidad y accesos QR).
  - `GET /api/admin/metricas`: Endpoint restringido a administradores que consolida estadísticas institucionales globales (usuarios por rol, docentes autorizados vs registrados, evaluaciones y cobertura RAG).
  - `MetricsService.ts`: Servicio TypeScript con tipado estricto para consumo de datos analíticos.
- **Panel de Métricas del Docente (`/docente/metricas`):** Vista interactiva con selector de cursos, tarjetas de métricas, distribución de origen de documentos (IA vs Plantillas vs Subidos), balance de visibilidad y ranking de evaluaciones más consultadas por alumnos.
- **Panel de Métricas del Administrador (`/admin/metricas`):** Vista institucional con KPIs globales, desglose de usuarios y adopción del sistema.
- **Integración en Navegación Lateral:** Activación de las rutas funcionales en `DocenteSidebar.tsx` y `AdminSidebar.tsx`.

## Capabilities

### New Capabilities

- `analytics-metrics`: Provee la agregación, cálculo y presentación de métricas operativas y analíticas de la plataforma, segmentando la información según el rol del usuario (docente contextual vs administrador global).

### Modified Capabilities

*(Ninguna)*

## Impact

- **Código Afectado:**
  - `frontend/src/services/metrics/MetricsService.ts`: Nuevo servicio de métricas.
  - `frontend/src/pages/api/docente/metricas.ts`: Nuevo endpoint API para docentes.
  - `frontend/src/pages/api/admin/metricas.ts`: Nuevo endpoint API para administradores.
  - `frontend/src/pages/docente/metricas/index.astro` y `frontend/src/components/metricas/DocenteMetricsView.tsx`: Nuevas páginas y componentes docentes.
  - `frontend/src/pages/admin/metricas/index.astro` y `frontend/src/components/metricas/AdminMetricsView.tsx`: Nuevas páginas y componentes administrativos.
  - `frontend/src/components/navigation/DocenteSidebar.tsx` y `frontend/src/components/navigation/AdminSidebar.tsx`: Actualización de enlaces de navegación (`href: '/docente/metricas'` y `href: '/admin/metricas'`).
- **Base de Datos y Seguridad:** No requiere nuevas migraciones; opera consultando eficientemente las tablas existentes (`tabla_archivo`, `tabla_evaluacion`, `tabla_acceso`, `tabla_curso`, `tabla_control_acceso`, `tabla_usuario`, `tabla_docente_autorizado` y `tabla_vector`).
