# Tasks: Módulo de Métricas y Analítica Administrativa

## 1. Endpoints de Agregación y Capa de Datos (Backend / API)

- [x] 1.1 Implementar el endpoint seguro `frontend/src/pages/api/docente/metricas.ts` con validación de sesión de docente, soporte de filtrado opcional por `cursoId`, cómputo de KPIs, balance de autoría (IA, plantilla, subido), estados de visibilidad, desglose de accesos QR y ranking de evaluaciones.
- [x] 1.2 Implementar el endpoint seguro `frontend/src/pages/api/admin/metricas.ts` con validación estricta de rol `ADMIN`, agregación global de usuarios por rol, total de cursos y evaluaciones, adopción global de IA, estadísticas de acceso institucionales y conteo de vectores en `tabla_vector`.
- [x] 1.3 Implementar el servicio cliente `frontend/src/services/metrics/MetricsService.ts` definiendo las interfaces DTOs y los métodos `getDocenteMetrics(courseId?: string)` y `getAdminMetrics()`.

## 2. Componentes e Interfaces de Métricas para Docente y Administrador (Frontend / UI)

- [x] 2.1 Construir el componente `frontend/src/components/metricas/DocenteMetricsView.tsx` con selector interactivo de cursos, tarjetas métricas de KPIs, barras de progreso de origen de documentos, balance de visibilidad, estadísticas de accesos QR y tabla de ranking de evaluaciones más consultadas.
- [x] 2.2 Construir el componente `frontend/src/components/metricas/AdminMetricsView.tsx` con indicadores globales de gobernanza, nómina de usuarios por rol, adopción de herramientas de autoría, cobertura RAG y ranking de docentes con mayor volumen académico.
- [x] 2.3 Crear las páginas Astro `frontend/src/pages/docente/metricas/index.astro` y `frontend/src/pages/admin/metricas/index.astro` protegidas por autenticación y con renderizado en el layout correspondiente.
- [x] 2.4 Actualizar los enlaces de navegación en `frontend/src/components/navigation/DocenteSidebar.tsx` (`/docente/metricas`) y `frontend/src/components/navigation/AdminSidebar.tsx` (`/admin/metricas`).

## 3. Pruebas Unitarias y Verificación de Tipos

- [x] 3.1 Crear suite de pruebas unitarias en `frontend/src/test/MetricsService.test.ts` validando la correcta estructura de DTOs, cálculos porcentuales y consultas agregadas tanto para el ámbito docente como administrativo.
- [x] 3.2 Ejecutar la suite completa de pruebas unitarias con `pnpm --dir frontend test` y la verificación estricta de tipos de TypeScript con `pnpm --dir frontend exec tsc --noEmit`.

## Workflow follow-up

- Aplicar el cambio mediante el flujo `openspec-apply-change`.
- Ejecutar `pnpm openspec archive modulo-metricas-analiticas` tras la verificación exitosa para sincronizar la nueva capacidad maestra `analytics-metrics` en `openspec/specs/`.
