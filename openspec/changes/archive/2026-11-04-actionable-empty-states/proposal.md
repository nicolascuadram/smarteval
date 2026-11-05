# Proposal: Estados Vacíos Accionables e Interactivos en Tablas y Listados

## Why

Durante las pruebas de usabilidad con docentes, los usuarios intentaron interactuar naturalmente haciendo clic sobre el mensaje central informativo de los estados vacíos (por ejemplo, *"Aún no has creado ningún curso..."* o *"Crea tu primera evaluación..."*), esperando abrir el flujo de creación. Sin embargo, dichos mensajes eran texto plano estático no interactivo, obligando al usuario a buscar manualmente los botones secundarios o superiores en la interfaz y generando fricción de descubrimiento inicial.

## What Changes

- **Evolución del componente `TableEmptyState` en el sistema de diseño (`design-system`):**
  - Flexibilización de la propiedad `description` para aceptar `React.ReactNode` (permitiendo botones/enlaces enriquecidos) o adición de una prop de acción dedicada.
  - Estandarización de patrones visuales para llamadas a la acción dentro de estados vacíos (enlace/botón en color primario con subrayado o botón sutil accesible).
- **Acciones interactivas directas en `academic-courses`:**
  - En `CoursesList.tsx`: El mensaje de estado vacío incluye un disparador interactivo (*"Crea tu primer curso"*) que abre inmediatamente el modal `CreateCourseModal`.
  - En `GestoresManager.tsx`: En las secciones vacías de Co-Docentes y Ayudantes (cuando el docente tiene permisos de gestión), el mensaje permite invocar directamente el modal `AddGestorModal`.
  - En `CursoInicioView.tsx`: En la tarjeta de evaluaciones vacías, se incluye una llamada a la acción interactiva para crear la primera evaluación del curso.
- **Acción interactiva directa en `evaluation-lifecycle`:**
  - En `EvaluationsTable.tsx`: El mensaje de `TableEmptyState` incorpora un botón interactivo resaltado (*"Crea tu primera evaluación"*) que abre `CreateEvaluationModal`.
- **Acción interactiva directa en `file-management`:**
  - En `FilesTable.tsx`: El mensaje de `TableEmptyState` incorpora un botón interactivo resaltado (*"Sube tu primer archivo o enlace multimedia"*) que abre `UploadFileModal`.
- **Acciones complementarias en el cockpit del docente y administración:**
  - En `DocenteInicioView.tsx`: La tarjeta vacía de cursos del semestre actual permite invocar la creación de curso.
  - En `DocentesList.tsx`: El estado vacío de la tabla administrativa permite abrir `CreateDocenteModal`.

## Capabilities

### New Capabilities
*(Ninguna nueva capacidad; se extienden componentes y flujos existentes).*

### Modified Capabilities
- `design-system`: Especificación del estándar de componentes para estados vacíos interactivos y accionables (`TableEmptyState` y contenedores con llamadas a la acción directas).
- `academic-courses`: Requisitos de interacción directa desde estados vacíos de cursos, equipo docente e inicio de asignatura.
- `evaluation-lifecycle`: Requisito de interacción directa para abrir la creación de evaluaciones desde el estado vacío de la tabla.
- `file-management`: Requisito de interacción directa para abrir la subida/creación de archivos desde el estado vacío de la tabla.

## Impact

- **Componentes UI (`frontend/src/components/`):**
  - `ui/Table.tsx` (`TableEmptyState`)
  - `cursos/CoursesList.tsx`
  - `cursos/GestoresManager.tsx`
  - `cursos/CursoInicioView.tsx`
  - `evaluaciones/EvaluationsTable.tsx`
  - `archivos/FilesTable.tsx`
  - `docente/DocenteInicioView.tsx`
  - `admin/DocentesList.tsx`
- **Dependencias y APIs:** Ningún impacto en contratos backend ni esquemas SQL; es un refinamiento puramente frontend enfocado en ergonomía y UX.
- **Accesibilidad:** Los disparadores serán botones HTML semánticos (`<button type="button">`) con indicadores de foco visibles, soporte de teclado y contraste accesible cumpliendo WCAG 2.1 AA e Impeccable.
