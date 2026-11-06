# Design: system-wide-pagination

## Context
Ver motivación en `proposal.md`. Actualmente, la plataforma SmartEval carga y renderiza colecciones completas en pantalla (o aplica recortes estáticos como `.slice(0, 6)`), lo que en escenarios de producción con decenas de asignaturas, evaluaciones o notificaciones genera scrolls interminables. Adicionalmente, el componente `TableFooter` en `@components/ui/Table.tsx` poseía botones estáticos deshabilitados sin lógica de paginación activa.

## Goals / Non-Goals

**Goals:**
- Implementar el hook estándar `usePagination<T>` para desacoplar el cálculo de páginas, partición de listas (`slice`) y reseteo automático de página ante búsquedas o filtros.
- Extender `TableFooter` para ofrecer paginación interactiva nativa integrada al pie de tablas de datos.
- Crear el componente `ListPagination` con estilo desacoplado (`mt-6`, contenedor con borde y sombra sutil) para cuadrículas de tarjetas y listas de notificaciones.
- Garantizar estabilidad visual estricta (`CLS ~ 0`), eliminando cualquier animación de scroll (`window.scrollTo`) para permitir clics sucesivos en los controles sin desplazamiento del cursor.
- Integrar la paginación en los 14 puntos especificados del sistema con sus tamaños de página optimizados.

**Non-Goals:**
- No se implementa paginación por cursores u offsets en backend SQL en esta fase; las colecciones por curso o docente se cargan completas en el cliente (cientos de registros como máximo), permitiendo filtrado instantáneo por texto sin latencia de red.
- No se alteran los estilos de bloques de examen en KaTeX ni plantillas pedagógicas.

## Decisions

### 1. Paginación Reactiva en Cliente mediante Hook Centralizado (`usePagination`)
- **Decisión:** Implementar `usePagination<T>(items: T[], pageSize: number, initialPage?: number)` en `@core/hooks/usePagination.ts`.
- **Firma y Contrato:**
  ```typescript
  export interface UsePaginationReturn<T> {
      currentPage: number;
      totalPages: number;
      paginatedItems: T[];
      pageSize: number;
      totalItems: number;
      startIndex: number; // 1-based para display
      endIndex: number;   // 1-based para display
      setPage: (page: number) => void;
      nextPage: () => void;
      prevPage: () => void;
      hasNextPage: boolean;
      hasPrevPage: boolean;
  }
  ```
- **Razón:** Centraliza la lógica matemática y garantiza que cuando `items` cambia (por búsqueda o filtro), la página activa se reinicie automáticamente a 1 si la página actual excede el nuevo `totalPages`.

### 2. Dos Estilos de Diseño Semánticos y Diferenciados
- **Estilo Tabla (Pie de Tabla Integrado):**
  - Implementado en `TableFooter`:
    ```tsx
    <TableFooter
        currentPage={pagination.currentPage}
        totalPages={pagination.totalPages}
        totalItems={filtered.length}
        startIndex={pagination.startIndex}
        endIndex={pagination.endIndex}
        onPrevPage={pagination.prevPage}
        onNextPage={pagination.nextPage}
        label="evaluaciones"
    />
    ```
  - Mantiene el estilo plano acoplado al contenedor de la tabla (`border-t border-border bg-surface px-6 py-3.5`).
- **Estilo Cards y Listados (Desacoplado):**
  - Implementado en `@components/ui/ListPagination.tsx`:
    - Margen superior `mt-6` que separa la cuadrícula de tarjetas de los controles.
    - Contenedor con `bg-surface border border-border rounded-2xl p-3 sm:px-5 sm:py-3.5 shadow-2xs flex items-center justify-between`.
    - Resumen numérico: `Mostrando 1–6 de 18 cursos`.
    - Botones de navegación táctiles (32×32px) con `ChevronLeftIcon` y `ChevronRightIcon` e indicador `Página X de Y`.

### 3. Invariante de Inmutabilidad de Scroll y Cero Saltos de Cursor
- **Decisión:** Prohibir llamadas a `window.scrollTo` o transiciones de scroll al avanzar o retroceder páginas.
- **Razón:** El usuario docente o estudiante debe poder avanzar múltiples páginas consecutivas manteniendo el cursor fijo sobre el botón "Siguiente" sin que el botón se mueva vertical u horizontalmente.
- **Técnica:** Los botones poseen dimensiones fijas (`w-8 h-8 rounded-lg flex items-center justify-center`) y estado `disabled` accesible con `opacity-40 cursor-not-allowed`.

### 4. Distribución de Densidad de Elementos por Página

```mermaid
flowchart TD
    subgraph Tablas["Tablas de Datos (10 ítems/página)"]
        T1["EvaluationsTable (10)"]
        T2["StudentAccessManager (10)"]
        T3["FilesTable (10)"]
        T4["DocentesList (10)"]
    end

    subgraph Cuadriculas["Cuadrículas de Cards (4-6 ítems/página)"]
        C1["DocenteInicioView: Semestre Actual (6)"]
        C2["CoursesList (6)"]
        C3["EvaluacionInicioView: Material de Apoyo (6)"]
        C4["StudentCoursesView (6)"]
        C5["CursoInicioView: Evaluaciones Visibles (4)"]
        C6["RecentEvaluationsList (4)"]
        C7["StudentCourseDetailView (5)"]
        C8["EvaluationAccessGuard: /e/[id] (5)"]
    end

    subgraph Notificaciones["Listados de Notificaciones (8 ítems/página)"]
        N1["DocenteNotificationsView (8)"]
        N2["StudentNotificationsView (8)"]
    end

    Tablas --> TF["TableFooter Integrado"]
    Cuadriculas --> LP["ListPagination Desacoplado (mt-6)"]
    Notificaciones --> LP
```

## Risks / Trade-offs

- **[Riesgo] Última página con menos elementos altera la altura del contenedor:**
  - *Mitigación:* Se añade una altura mínima sutil o contención en las cuadrículas (`min-h-[...]` en tarjetas) para evitar saltos drásticos de layout (`layout shift`) y mantener los controles en un área estable.
- **[Riesgo] Discrepancia entre elementos filtrados y página actual:**
  - *Mitigación:* El hook `usePagination` observa el array de entrada; si el total de elementos disminuye tras escribir en un buscador y la página actual queda fuera de rango, automáticamente restablece `currentPage = 1`.
