# Proposal: Vistas de Inicio del Docente y Repositorio Destacado

## Why
Actualmente, las pestañas de navegación con ícono de casa ("Inicio") en el Sidebar del docente carecen de vistas dedicadas en los tres niveles del sistema: a nivel global redirige inmediatamente al listado de cursos, a nivel de curso redirige al listado de evaluaciones, y a nivel de evaluación redirige directamente a la tabla de archivos. Esto priva al docente de un tablero de mando o vista panorámica ("Cockpit") que consolide el estado pedagógico, las métricas inmediatas de interacción estudiantil y recomendaciones contextuales para orientar su labor.

Adicionalmente, dentro de una evaluación los estudiantes se enfrentan a un repositorio plano de archivos donde no se diferencian claramente el Documento Oficial (prueba, certamen, proyecto) y el Instrumento Oficial de corrección (pauta, rúbrica), y en la gestión de asignaturas el campo de período es texto libre susceptible a inconsistencias tipográficas. Implementar estas vistas de inicio junto con la capacidad de destacar materiales oficiales y estandarizar períodos elevará la calidad de la experiencia académica tanto para docentes como para alumnos.

## What Changes
- **Vistas de Inicio del Docente (Tableros de Mando en 3 niveles):**
  - **Inicio Global (`/docente`):** Muestra el período activo actual, tarjetas de cursos recientes ordenados cronológicamente por período descendente, y un estado vacío proactivo que redirige a cursos abriendo directamente el modal de creación de asignaturas.
  - **Inicio de Curso (`/docente/curso/[id_curso]`):** Muestra evaluaciones en estado visible con desglose de accesos estudiantiles (QR vs. directo), métricas clave del curso, alertas proactivas pedagógicas (sin evaluaciones, evaluaciones ocultas, sin estudiantes matriculados, sin ayudante de cátedra asignado), y modal con código QR del curso descargable y proyectable.
  - **Inicio de Evaluación (`/docente/curso/[id_curso]/evaluacion/[id_evaluacion]`):** Tablero de completitud pedagógica con dos Hero Cards destacadas: **Documento Oficial** y **Instrumento Oficial** (rúbrica/pauta), motivando explícitamente al docente a incorporar rúbricas de evaluación; contador de materiales de apoyo secundarios y accesos directos de un clic a "Plantillas" y "Generar con IA".
- **Estandarización de Rutas del Sidebar Docente:**
  - Actualización de los enlaces de las pestañas "Inicio" para utilizar las rutas base canónicas:
    - Nivel Global: `href: '/docente'`
    - Nivel Curso: `href: '/docente/curso/[id_curso]'`
    - Nivel Evaluación: `href: '/docente/curso/[id_curso]/evaluacion/[id_evaluacion]'`
  - Reubicación de la tabla de archivos de evaluación a `/docente/curso/[id_curso]/evaluacion/[id_evaluacion]/archivos`.
- **Archivos Destacados (`es_destacado`):**
  - Incorporación del atributo booleano `es_destacado` en `tabla_archivo` con índice único parcial asegurando a nivel de base de datos que exista como máximo un Documento y un Instrumento destacado por evaluación.
  - Capacidad en la tabla y tarjetas de archivo para marcar o alternar un archivo como destacado.
- **Hero Cards en Repositorio Estudiantil (`/e/[id]`):**
  - Reorganización de la vista pública de evaluación para ubicar en la zona superior dos Hero Cards visuales para el Documento e Instrumento oficiales destacados, desplegando los materiales de apoyo y archivos secundarios en una sección inferior diferenciada.
- **Selector Dinámico de Período Académico:**
  - Sustitución del campo de texto libre `periodo` en `CreateCourseModal.tsx` y `EditCourseModal.tsx` por un selector estructurado con el formato `YYYY-S` (ejemplo: `2025-1`, `2025-2`, `2026-1`, `2026-2`, `2027-1`, `2027-2`), centrado dinámicamente en el año en curso.
- **Código QR y Control de Acceso a Nivel de Curso:**
  - Generación de código QR para la asignatura (ruta `/c/[id_curso]`).
  - Resolución de acceso: si el curso es restringido, verifica la matrícula del estudiante en la lista blanca (`tabla_control_acceso`); si el curso es público, permite el acceso y audita el ingreso del alumno autenticado en `tabla_acceso`.
- **Rediseño del Modo Proyección de Códigos QR (Evaluación y Curso):**
  - Rediseño Impeccable landscape en 2 columnas para salas y proyectores (pasos pedagógicos numerados 1-2-3 y URL directa en la columna izquierda, tarjeta QR acotada a `max-h-[50vh]` en la derecha).
  - Garantía estricta de cero desbordes (`100vh` sin barras de desplazamiento vertical).
  - Integración de alternancia de pantalla completa nativa y salida con tecla <kbd>ESC</kbd>.
- **Rediseño y Descongestión de la Tabla de Archivos:**
  - Presentación en dos filas: fila superior con ícono y nombre completo legible (`line-clamp-2 break-words`), fila inferior con badges informativos (`DOCUMENTO`/`INSTRUMENTO`, `PLANTILLA`/`IA`, `QR`, `DESTACADO`) con flujo flexible `flex-wrap`.
  - Ampliación de la columna "Nombre" al 46% y reducción de la columna "Acciones" al 10%.
  - Descongestión de botones en fila conservando únicamente "Editar Plantilla" y "Configuración".
  - Reubicación de acciones secundarias (alternar condición de destacado, descarga original y eliminación de archivo) en el modal de configuración `FileSettingsModal`.
- **Ajustes en Modales de Generación Asistida con IA:**
  - Supresión de botones de sugerencias numéricas prefabricadas en el modal de generación de documentos que inducían a error sobre el alcance del servicio de IA.
  - Textos de indicación pedagógica y placeholders orientados a contenidos conceptuales.
  - Filtrado estricto de archivos de contexto en el modal de generación de instrumentos para admitir exclusivamente archivos de tipo `DOCUMENTO` oficiales.
- **Herramienta de Migración Incremental de Base de Datos:**
  - Script operativo `scripts/migrate.mjs` y comando `pnpm run db:migrate` para aplicar cambios incrementales desde `backend/dev/migrations/*.sql` en desarrollo de forma declarativa e idempotente sin destruir datos existentes.
- **Fuera de Alcance (Out of Scope):**
  - La simulación interactiva de vista de estudiante para el docente queda explícitamente descartada para evitar discrepancias de responsividad móvil/escritorio y sobrecarga de estado.

## Capabilities

### New Capabilities
- `teacher-cockpit`: Tableros de mando pedagógicos para docentes en tres niveles de granularidad (Global en `/docente`, Curso en `/docente/curso/[id_curso]`, y Evaluación en `/docente/curso/[id_curso]/evaluacion/[id_evaluacion]`), con indicadores de salud pedagógica, métricas rápidas de interacción, navegación por migas de pan y modo de proyección en aula para códigos QR adaptativo a proyectores.

### Modified Capabilities
- `academic-courses`: Estandarización de períodos académicos mediante selector dinámico `YYYY-S` en formularios de asignaturas, soporte de enlace/código QR para acceso y auditoría a nivel de curso, y herramienta de migración incremental `db:migrate`.
- `file-management`: Soporte para Archivos Destacados (`es_destacado`) con restricción de unicidad para Documento e Instrumento oficial, visualización en Hero Cards destacadas para el estudiante, y optimización ergonómica de la tabla de archivos (nombre en 2 filas, acciones descongestionadas y modal de configuración centralizado).
- `ai-material-generation`: Modales de generación asistida con instrucciones conceptuales precisas sin sugerencias engañosas, y restricción de archivos de referencia a documentos de evaluación académica auténticos.

## Impact
- **Base de Datos:**
  - Migración `018_archivo_destacado_y_acceso_curso.sql` añadiendo columna `es_destacado` en `tabla_archivo` con índice único parcial, y actualizando `tabla_acceso` para permitir `ref_curso` opcional cuando el acceso sea a nivel de curso.
  - Sincronización estricta en `backend/dev/schema.sql` y `backend/dev/rls_policies.sql`.
- **Backend FastAPI:**
  - Extensión de esquemas Pydantic y endpoints de archivos para alternar el estado `es_destacado`.
  - Endpoint de registro de accesos estudiantiles para admitir opcionalmente `ref_curso`.
- **Frontend Astro & React:**
  - Nuevas vistas y componentes: `DocenteInicioView.tsx`, `CursoInicioView.tsx`, `EvaluacionInicioView.tsx`, `CourseQrModal.tsx`, `HeroFileCard.tsx`.
  - Nuevas páginas Astro: `frontend/src/pages/docente/index.astro`, `frontend/src/pages/docente/curso/[id_curso]/index.astro`, `frontend/src/pages/docente/curso/[id_curso]/evaluacion/[id_evaluacion]/index.astro`, `frontend/src/pages/docente/curso/[id_curso]/evaluacion/[id_evaluacion]/archivos/index.astro`, `frontend/src/pages/c/[id].astro`.
  - Actualización de navegación en `DocenteSidebar.tsx` y `DocenteLayout.astro`.
  - Actualización de `CreateCourseModal.tsx`, `EditCourseModal.tsx` y `EvaluationAccessGuard.tsx`.
