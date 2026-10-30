# Design: Módulo de Métricas y Analítica Administrativa

## Context

El sistema SmartEval concentra una gran cantidad de datos operativos y de interacción académica distribuidos entre diversas tablas relacionales (`tabla_curso`, `tabla_evaluacion`, `tabla_archivo`, `tabla_acceso`, `tabla_control_acceso`, `tabla_usuario`, `tabla_docente_autorizado` y `tabla_vector`). Sin embargo, dicha información no se encontraba agregada ni sintetizada visualmente para la toma de decisiones. 

El presente diseño articula la arquitectura de recolección, cálculo y presentación de métricas tanto para docentes (enfoque pedagógico y de aula) como para administradores (enfoque institucional y de infraestructura).

---

## Goals / Non-Goals

**Goals:**
- Proveer dos endpoints seguros de servidor en Astro:
  1. `GET /api/docente/metricas`: Agrega los datos del docente autenticado con soporte para filtrado opcional por `cursoId`.
  2. `GET /api/admin/metricas`: Agrega los indicadores globales de toda la plataforma con validación estricta de rol `ADMIN`.
- Implementar `MetricsService.ts` en `frontend/src/services/metrics/` con contratos de interfaz TypeScript fuertemente tipados (`DocenteMetricsDTO`, `AdminMetricsDTO`).
- Construir vistas reactivas de alta fidelidad visual en Tailwind CSS:
  - `DocenteMetricsView.tsx`: Selector de asignaturas, KPIs de resumen, distribución de origen documental (`IA` vs `Plantilla` vs `Subido`), balance de visibilidad y ranking de interacción QR.
  - `AdminMetricsView.tsx`: Métricas de gobernanza, nómina global de usuarios por rol, adopción de IA, cobertura de RAG (`tabla_vector`) y top de docentes activos.
- Habilitar los enlaces de navegación correspondientes en `DocenteSidebar.tsx` y `AdminSidebar.tsx`.

**Non-Goals:**
- No se incorporan librerías externas pesadas de gráficos (Chart.js, Recharts o D3) para evitar inflar el bundle de Astro y prevenir desajustes de hidratación SSR. La representación gráfica se realiza mediante barras de porcentaje visuales, tarjetas métricas y tablas enriquecidas en Tailwind CSS nativo.
- No se crean nuevas tablas de base de datos ni modelos agregados pesados; la agregación se realiza mediante consultas SQL optimizadas aprovechando los índices existentes.

---

## Decisions

### 1. Dos Endpoints Especializados vs. Endpoint Polimórfico
- **Decisión:** Implementar dos rutas separadas (`/api/docente/metricas` y `/api/admin/metricas`).
- **Razón:** Aislamiento de seguridad y principio de mínimo privilegio. El endpoint docente solo tiene acceso a los cursos del usuario autenticado (verificando `ref_docente` o `tabla_gestor_curso`). El endpoint administrativo exige rol `ADMIN` y utiliza `getAdminClient()` con `service_role` para agregaciones globales.

### 2. Renderizado Visual Nativo con Tailwind CSS
- **Decisión:** Modelar gráficos de distribución porcentual utilizando componentes nativos de barras de progreso compuestas, insignias de estado y tarjetas estadísticas (*KPI Cards*).
- **Razón:** Consistencia absoluta con la paleta de colores institucional (`primary`, `secondary`, `tertiary`, `heading`, `emerald`, `amber`), soporte perfecto para dispositivos móviles y escritorio, y cero dependencias externas.

---

## Diagrama de Flujo y Arquitectura

```mermaid
flowchart TD
    subgraph Frontend["Frontend (Astro + React)"]
        DS["DocenteSidebar / AdminSidebar"] --> ViewDoc["/docente/metricas (DocenteMetricsView)"]
        DS --> ViewAdm["/admin/metricas (AdminMetricsView)"]
        ViewDoc --> MS["MetricsService.getDocenteMetrics(courseId)"]
        ViewAdm --> MS2["MetricsService.getAdminMetrics()"]
    end

    subgraph BackendAPI["Astro Server Endpoints"]
        MS --> ApiDoc["GET /api/docente/metricas"]
        MS2 --> ApiAdm["GET /api/admin/metricas"]
        ApiDoc --> AuthGuardDoc["Verificar JWT + Cursos Docente"]
        ApiAdm --> AuthGuardAdm["Verificar JWT + Rol ADMIN"]
    end

    subgraph SupabaseDB["Base de Datos PostgreSQL"]
        AuthGuardDoc --> QDoc["Agregación: tabla_curso, tabla_evaluacion, tabla_archivo, tabla_acceso"]
        AuthGuardAdm --> QAdm["Agregación Global: tabla_usuario, tabla_docente_autorizado, tabla_vector, etc."]
    end
```

---

## Contratos de Interfaces (DTOs)

```typescript
export interface DocenteKPIs {
    totalCursos: number;
    totalEvaluaciones: number;
    totalMateriales: number;
    totalAccesos: number;
    totalEstudiantesEnrolados: number;
}

export interface OrigenDocumentosStats {
    ia: number;
    plantilla: number;
    subido: number;
    porcentajeIA: number;
    porcentajePlantilla: number;
    porcentajeSubido: number;
}

export interface VisibilidadStats {
    visibles: number;
    ocultos: number;
    programados: number;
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
    rankingEvaluaciones: EvaluacionRankingItem[];
    cursosDisponibles: { id: string; nombre: string; codigo: string }[];
}

export interface AdminMetricsDTO {
    kpis: {
        totalUsuarios: number;
        totalEstudiantes: number;
        totalDocentesActivos: number;
        totalDocentesPendientes: number;
        totalAdministradores: number;
        totalCursos: number;
        totalEvaluaciones: number;
        totalMateriales: number;
        totalAccesosGlobales: number;
        totalFragmentosVectoriales: number;
    };
    origenesGlobales: OrigenDocumentosStats;
    accesosGlobales: AccesosStats;
    topDocentes: {
        id: string;
        nombreCompleto: string;
        correo: string;
        cursosCount: number;
        evaluacionesCount: number;
        materialesCount: number;
    }[];
}
```

---

## Risks / Trade-offs

- **[Riesgo]** Latencia en consultas analíticas en bases de datos con gran cantidad de registros en `tabla_acceso`.
  - **Mitigación:** Las consultas de métricas emplean proyecciones reducidas con filtros indexados (`ref_evaluacion`, `ref_gestor`, `ref_curso`, `tipo_acceso`) y conteos `count: 'exact', head: true` o agregaciones en memoria de conjuntos acotados.
- **[Riesgo]** Docente que no tiene asignaturas creadas aún.
  - **Mitigación:** El backend y el frontend manejan explícitamente estados vacíos con contadores en cero y recomendaciones accionables.
