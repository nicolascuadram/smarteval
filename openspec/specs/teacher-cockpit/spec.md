---
module: teacher-cockpit
subsystem: academic-management
version: 1.1.0
status: stable
owner_agent_role: feature-developer
criticality: medium
dependencies:
  - openspec/specs/academic-courses/spec.md
  - openspec/specs/evaluation-lifecycle/spec.md
  - openspec/specs/file-management/spec.md
  - openspec/specs/qr-fast-access/spec.md
---

# Capacidad: Tableros de Mando Docentes (teacher-cockpit)

## Purpose
Proveer a los docentes tableros de mando consolidados ("Cockpits") en tres niveles jerárquicos (Global, Curso y Evaluación), guiando proactivamente la completitud pedagógica, visibilizando métricas clave de acceso estudiantil y ofreciendo atajos contextuales eficientes.

---

## 1. Contratos de Datos e Interfaces

### Tipos de Dominio (TypeScript)
```typescript
export interface CourseHealthMetrics {
    totalEvaluations: number;
    visibleEvaluations: number;
    hiddenEvaluations: number;
    totalAccessCount: number;
    qrAccessCount: number;
    directAccessCount: number;
    studentsEnrolledCount: number;
    hasTeachingAssistant: boolean;
    isPublic: boolean;
}
```

### Servicios Consumidos
- `CourseService.getCoursesByTeacher(teacherId)` y `CourseService.getCourseHealthMetrics(courseId)` ([`CourseService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/academic/CourseService.ts)).
- `EvaluationService.getEvaluationsByCourse(courseId)` ([`EvaluationService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/academic/EvaluationService.ts)).
- `FileService.getFilesByEvaluation(evalId)` ([`FileService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/academic/FileService.ts)).
- `getCurrentPeriod()` / `sortPeriodsDesc()` ([`period.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/utils/period.ts)).

---

## Requirements

### Requirement: Tablero de Inicio Global del Docente
El sistema DEBE (SHALL) proveer una vista de inicio docente en `/docente` (`DocenteInicioView`) separando los cursos del semestre actual (paginados a 6 tarjetas) de los períodos pasados o futuros, con un estado vacío que abre `CreateCourseModal` inline.

#### Scenario: Visualización de cursos separados por semestre actual y otros períodos
- **WHEN** un docente autenticado accede a `/docente` con asignaturas registradas
- **THEN** `DocenteInicioView` separa los cursos del semestre actual (`getCurrentPeriod()`, paginados a 6 tarjetas por página con `ListPagination`) de los cursos de períodos pasados o futuros (listados debajo sin paginar).

#### Scenario: Estado vacío con creación inline y redirección al curso
- **WHEN** el docente accede a `/docente` y no posee ningún curso creado ni asignado
- **THEN** el sistema despliega una tarjeta de estado vacío cuyo botón abre `CreateCourseModal` inline y, tras crear el curso, redirige directamente a `/docente/curso/[id]`.

#### Scenario: Visualización de migas de pan en nivel raíz
- **WHEN** el docente se encuentra en la vista `/docente`
- **THEN** el componente de migas de pan renderiza visiblemente el elemento "Inicio" con su ícono y estado de página actual (`aria-current="page"`).

### Requirement: Modo Proyección en Aula para Códigos QR
El sistema DEBE (SHALL) proveer un modo de proyección a pantalla completa para códigos QR de cursos y evaluaciones en 2 columnas (`100vh`), con alternancia fullscreen nativa y salida rápida mediante Escape.

#### Scenario: Proyección en sala de clases sin cortes verticales
- **WHEN** el docente activa el modo proyección de un código QR (`CourseQrModal` o `EvaluationQrModal`)
- **THEN** el sistema despliega una interfaz landscape en dos columnas (pasos pedagógicos 1-2-3 y URL de respaldo a la izquierda; tarjeta QR raster a la derecha acotada a `max-h-[50vh]`) sin barras de desplazamiento vertical.

#### Scenario: Control de pantalla completa y salida con Escape
- **WHEN** el usuario pulsa el botón de pantalla completa o presiona la tecla Escape durante la proyección
- **THEN** el sistema conmuta el modo pantalla completa nativo del navegador o cierra inmediatamente la vista de proyección.

### Requirement: Tablero de Inicio a Nivel de Curso
El sistema DEBE (SHALL) proveer una vista de inicio de curso en `/docente/curso/[id_curso]` (`CursoInicioView`) con 4 KPI cards, evaluaciones visibles paginadas, alertas de salud pedagógica y botones de acceso a Código QR y Nueva Evaluación.

#### Scenario: Despliegue de KPIs y métricas de acceso por evaluación
- **WHEN** el docente accede al inicio del curso
- **THEN** `CursoInicioView` presenta 4 tarjetas KPI (`Evaluaciones Visibles`, `Accesos Estudiantiles`, `Vía de Acceso` y `Nómina de Estudiantes`) junto al listado de evaluaciones visibles con desglose de escaneos QR vs enlaces directos.

#### Scenario: Paginación de tarjetas de evaluaciones visibles
- **WHEN** existen más de 4 evaluaciones visibles en el inicio del curso
- **THEN** el sistema pagina las tarjetas a 4 unidades por página mediante `ListPagination` sin desplazar la ventana.

#### Scenario: Detección proactiva de alertas pedagógicas
- **WHEN** `CourseService.getCourseHealthMetrics` detecta ausencia de evaluaciones, todas ocultas, sin lista blanca o sin ayudante de cátedra
- **THEN** el sistema despliega bloques de recomendación pedagógica con enlaces directos a la acción sugerida.

#### Scenario: Generación y proyección de Código QR del curso
- **WHEN** el docente presiona el botón `"Código QR"` en `CursoInicioView`
- **THEN** `CourseQrModal` genera una imagen PNG raster de 480px mediante `QRCode.toDataURL` apuntando a `/c/[id]?src=qr`, permitiendo descargarla o proyectarla en pantalla completa.

### Requirement: Tablero de Inicio a Nivel de Evaluación y Completitud Pedagógica
El sistema DEBE (SHALL) proveer una vista de inicio en `/docente/curso/[id_curso]/evaluacion/[id_evaluacion]` (`EvaluacionInicioView`) con Hero Cards de Documento e Instrumento Oficial, visor integrado `FileViewerModal` y recursos de apoyo paginados.

#### Scenario: Despliegue de Hero Cards con fallback de archivo único
- **WHEN** el docente ingresa al inicio de una evaluación
- **THEN** `EvaluacionInicioView` muestra el Documento y el Instrumento marcados con `es_destacado = true` (aplicando fallback automático si existe un único archivo de ese tipo) y permite previsualizarlos con `FileViewerModal`.

#### Scenario: Alerta orientadora ante ausencia de Instrumento Oficial
- **WHEN** la evaluación no tiene asignado un Instrumento Oficial (`!officialInstrument`)
- **THEN** la Hero Card del Instrumento muestra la alerta `"¡Agrega una Rúbrica!"` con 3 botones de acción directa: Generar con IA, Usar Plantillas y Subir Archivo.

#### Scenario: Paginación y métricas de materiales de apoyo
- **WHEN** el tablero de evaluación carga los archivos complementarios
- **THEN** exhibe el contador de materiales de apoyo, un enlace a `/archivos` y pagina la cuadrícula a 6 recursos por página cuando supera dicho límite.

---

## 2. Mapeo de Código Fuente (Code Map)

- **Componentes Cockpit:**
  - [`frontend/src/components/docente/DocenteInicioView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/docente/DocenteInicioView.tsx): Cockpit global en `/docente` con `CreateCourseModal` inline, separación de períodos y paginación.
  - [`frontend/src/components/cursos/CursoInicioView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/CursoInicioView.tsx): Cockpit de curso con 4 KPI cards, alertas pedagógicas, `CourseQrModal` y `CreateEvalModal`.
  - [`frontend/src/components/evaluaciones/EvaluacionInicioView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/evaluaciones/EvaluacionInicioView.tsx): Cockpit de evaluación con Hero Cards, alerta `"¡Agrega una Rúbrica!"` (3 botones) y `FileViewerModal`.
  - [`frontend/src/components/cursos/CourseQrModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/CourseQrModal.tsx) y [`frontend/src/components/evaluaciones/EvaluationQrModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/evaluaciones/EvaluationQrModal.tsx): Generación QR PNG raster 480px y Modo Proyección en aula.
  - [`frontend/src/components/archivos/viewer/FileViewerModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/archivos/viewer/FileViewerModal.tsx): Visor polimórfico integrado para previsualización desde Hero Cards y recursos de apoyo.
- **Páginas Astro:**
  - [`frontend/src/pages/docente/index.astro`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/docente/index.astro): Ruta `/docente`.
  - [`frontend/src/pages/docente/curso/[id_curso]/index.astro`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/docente/curso/[id_curso]/index.astro): Ruta `/docente/curso/[id_curso]`.
  - [`frontend/src/pages/docente/curso/[id_curso]/evaluacion/[id_evaluacion]/index.astro`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/docente/curso/[id_curso]/evaluacion/[id_evaluacion]/index.astro): Ruta `/docente/curso/[id_curso]/evaluacion/[id_evaluacion]`.
