---
module: academic-courses
subsystem: academic-management
version: 1.0.0
status: stable
owner_agent_role: feature-developer
criticality: high
dependencies:
  - backend/dev/schema.sql#tabla_curso
  - backend/dev/schema.sql#tabla_gestor_curso
  - backend/dev/schema.sql#tabla_control_acceso
  - backend/dev/rls_policies.sql
  - openspec/specs/auth-access/spec.md
---

# Capacidad: Gestión Integral de Cursos, Equipo Docente y Estudiantes (academic-courses)

## Purpose
Administrar el dominio académico central de la plataforma SmartEval, actuando el Curso como Aggregate Root que encapsula su configuración, la delegación de permisos a co-docentes y ayudantes de cátedra (`GestorCurso`), y el control de matrícula y acceso de estudiantes (`ControlAccesoCurso`).

---

## 1. Bounded Context y Límites de Responsabilidad

### Responsabilidades Primarias
- Crear, editar, listar y eliminar cursos académicos asociados a un docente titular (`ref_docente`).
- Garantizar la unicidad lógica de cursos por código y período académico (`codigo`, `periodo`).
- Asignar y revocar colaboradores docentes (`tabla_gestor_curso`), clasificándolos dinámicamente según su rol global en `tabla_usuario`:
  - **Co-Docente:** Usuario con rol global `DOCENTE` con permisos de gestión sobre material y evaluaciones.
  - **Ayudante:** Usuario con rol global `ESTUDIANTE` con permisos contextuales otorgados exclusivamente dentro del curso.
- Despachar notificaciones en tiempo real al asignar nuevos gestores mediante [`NotificationService`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/notifications/NotificationService.ts).
- Gestionar la nómina de estudiantes autorizados (`tabla_control_acceso`) mediante carga individual o masiva (*batch*), con sanitización de correos y desduplicación.
- Resolver el estado de acceso para estudiantes mediante funciones RPC (`fn_es_curso_publico` y `fn_puede_estudiante_acceder_curso`):
  - **Curso Público:** Sin registros en `tabla_control_acceso`; visible y accesible para cualquier estudiante institucional.
  - **Curso Restringido:** Con al menos un correo registrado; solo accesible para los alumnos explícitamente autorizados.
- Proveer el portal y vistas de cursos para estudiantes, distinguiendo entre asignaturas cursadas y ayudantías asignadas.

### Fuera de Alcance (Non-Goals)
- No administra el ciclo de vida ni los estados de las evaluaciones (responsabilidad de `evaluation-lifecycle`).
- No almacena ni procesa archivos ni documentos adjuntos (responsabilidad de `file-management`).
- No genera instrumentos de evaluación mediante inteligencia artificial (responsabilidad de `ai-material-generation`).

---

## 2. Contratos de Datos e Interfaces

### Tipos de Dominio (TypeScript)
```typescript
export interface Curso {
    id: string;
    nombre: string;
    descripcion: string;
    codigo?: string | null;
    periodo: string;
    ref_docente: string;
    created_at: string;
    updated_at: string;
    docente?: Usuario;
    evaluaciones_count?: number;
}

export interface GestorCurso {
    id: string;
    ref_usuario: string;
    ref_curso: string;
    usuario?: Usuario;
    curso?: Curso;
}

export interface ControlAccesoCurso {
    id: string;
    ref_curso: string;
    correo_autorizado: string;
    created_at: string;
    updated_at: string;
    usuario?: Usuario | null;
}

export interface CourseTeam {
    titular: Usuario | null;
    coDocentes: GestorCurso[];
    ayudantes: GestorCurso[];
    curso: Curso | null;
}

export interface UserCoursePermissions {
    isTitular: boolean;
    isCoDocente: boolean;
    isAyudante: boolean;
    isGestor: boolean;
    canManageGestores: boolean;
    canEditCourse: boolean;
    rolEnCurso: 'TITULAR' | 'CO_DOCENTE' | 'AYUDANTE' | 'ADMIN' | 'SIN_ACCESO';
}

export interface BatchAddResult {
    added: number;
    ignored: number;
    errors: string[];
}
```

### Contratos de Persistencia (PostgreSQL / Supabase)
- **`public.tabla_curso`:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`.
  - `nombre VARCHAR(100) NOT NULL`, `descripcion VARCHAR(200) NOT NULL` (en formularios UI es opcional, enviando string vacío si se omite).
  - `codigo VARCHAR(50)` (opcional, nullable), `periodo VARCHAR(20) NOT NULL`.
  - `ref_docente UUID NOT NULL REFERENCES public.tabla_usuario(id) ON DELETE RESTRICT`.
  - `CONSTRAINT uq_curso_periodo UNIQUE (codigo, periodo)`.
  - Trigger `trg_validar_docente_curso` (`BEFORE INSERT OR UPDATE OF ref_docente`): verifica que el titular tenga rol `'DOCENTE'` o `'ADMIN'`.
  - RLS endurecida (`SEC-04`): lectura abierta (`SELECT USING (true)`) para resolución pública de metadatos de cursos en `/c/[id]` y `/e/[id]`, e inserción/edición/eliminación restringida a `DOCENTE`/`ADMIN` titulares (`ref_docente = auth.uid()` o `fn_es_admin`) y `service_role` (los gestores de `tabla_gestor_curso` no mutan directamente `tabla_curso`).
- **`public.tabla_gestor_curso`:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`.
  - `ref_usuario UUID NOT NULL REFERENCES public.tabla_usuario(id) ON DELETE CASCADE`.
  - `ref_curso UUID NOT NULL REFERENCES public.tabla_curso(id) ON DELETE CASCADE`.
  - `CONSTRAINT uq_usuario_curso UNIQUE (ref_usuario, ref_curso)`.
- **`public.tabla_control_acceso`:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`.
  - `ref_curso UUID NOT NULL REFERENCES public.tabla_curso(id) ON DELETE CASCADE`.
  - `correo_autorizado VARCHAR(255) NOT NULL`.
  - `CONSTRAINT chk_correo_autorizado CHECK (correo_autorizado LIKE '%@%')`.
  - `CONSTRAINT uq_curso_correo UNIQUE (ref_curso, correo_autorizado)`.

---

## 3. Invariantes Críticas del Sistema

> [!IMPORTANT]
> Las siguientes reglas de negocio rigen la consistencia del dominio de cursos y no deben ser vulneradas:

- **INV-CRS-01 (Unicidad Código-Período):** Cuando se proporciona un código de asignatura, no pueden coexistir dos asignaturas con el mismo código dentro del mismo período académico (`uq_curso_periodo`). El código de curso es opcional.
- **INV-CRS-02 (Integridad Referencial Docente):** Un docente titular no puede ser eliminado del sistema si mantiene cursos activos asignados (`ON DELETE RESTRICT` en `fk_curso_docente`).
- **INV-CRS-03 (Prohibición de Auto-Delegación):** El docente titular de un curso no puede ser agregado como gestor de su propio curso (`ref_docente !== ref_usuario`).
- **INV-CRS-04 (Membresía Única de Gestor):** Un usuario no puede estar registrado más de una vez en `tabla_gestor_curso` para el mismo curso (`uq_usuario_curso`).
- **INV-CRS-05 (Semántica Dual de Acceso Estudiantil):**
  - Si un curso tiene 0 registros en `tabla_control_acceso`, el curso es **Público** (`fn_es_curso_publico = true`).
  - Si tiene 1 o más registros, el curso es **Restringido** (`fn_es_curso_publico = false`) y solo los correos coincidentes (insensible a mayúsculas/minúsculas) tienen acceso (`fn_puede_estudiante_acceder_curso`).
- **INV-CRS-06 (Privilegios de Administración de Equipo y Matrícula):** Solo el docente titular del curso o un usuario con rol `ADMIN` tienen autorización en base de datos (`fn_es_titular_o_admin_curso`) para agregar/eliminar gestores o modificar la nómina de estudiantes autorizados.

---

## 4. Diagramas de Flujo y Estados

### Modelo Jerárquico del Aggregate Root (Curso)
```mermaid
classDiagram
    class Curso {
        +UUID id
        +String nombre
        +String codigo
        +String periodo
        +UUID ref_docente
    }
    class GestorCurso {
        +UUID id
        +UUID ref_usuario
        +UUID ref_curso
        +RolEnCurso clasificar()
    }
    class ControlAccesoCurso {
        +UUID id
        +UUID ref_curso
        +String correo_autorizado
    }
    class Usuario {
        +UUID id
        +String correo
        +RolUsuario rol
    }

    Curso "1" *-- "0..*" GestorCurso : equipo docente delegado
    Curso "1" *-- "0..*" ControlAccesoCurso : nómina de estudiantes
    Curso --> "1" Usuario : docente titular
    GestorCurso --> "1" Usuario : usuario gestor
    ControlAccesoCurso ..> "0..1" Usuario : cruce por correo institucional
```

### Flujo de Verificación de Acceso para Estudiantes
```mermaid
flowchart TD
    Start["Estudiante intenta ver curso /estudiante/curso/[id]"] --> CheckAyudante{"¿El estudiante es ayudante registrado en tabla_gestor_curso?"}
    CheckAyudante -- "Sí" --> ConcedeAcceso["Acceso Concedido (Perfil de Ayudante)"]
    CheckAyudante -- "No" --> CheckPublico{"¿El curso tiene lista de acceso? (fn_es_curso_publico)"}
    CheckPublico -- "No tiene (Público)" --> ConcedeAccesoEstudiante["Acceso Concedido (Estudiante Regular)"]
    CheckPublico -- "Tiene lista (Restringido)" --> CheckEmail{"¿El correo figura en tabla_control_acceso?"}
    CheckEmail -- "Coincide (LOWER/TRIM)" --> ConcedeAccesoEstudiante
    CheckEmail -- "No figura" --> DeniegaAcceso["Mensaje 'Curso no encontrado' o Acceso Denegado"]
```

---

## Requirements

### Requirement: Creación y Unicidad de Cursos
El sistema DEBE (SHALL) permitir a los docentes registrar nuevas asignaturas académicas validando la obligatoriedad de campos, la selección de un período canónico con formato estructurado `YYYY-S` y la unicidad del par código-período.

#### Scenario: Creación exitosa de curso
- **WHEN** un docente titular envía nombre, código, descripción y selecciona un período válido con formato estructurado `YYYY-S` (ej: `2026-2`)
- **THEN** se crea el curso en `tabla_curso` vinculado al `ref_docente` del usuario y se retorna la entidad creada.

#### Scenario: Intento de duplicar código en el mismo período
- **WHEN** se intenta crear un curso con un código y período que ya existen en `tabla_curso`
- **THEN** el sistema rechaza la operación lanzando un error descriptivo por conflicto de unicidad (`23505`).

### Requirement: Consulta y Agrupación de Cursos del Docente
El sistema DEBE (SHALL) consolidar en un solo listado los cursos donde el docente figura como titular y aquellos donde colabora como co-docente o ayudante.

#### Scenario: Listado unificado sin duplicados ni filtros bloqueados
- **WHEN** un docente solicita sus cursos mediante `CourseService.getCoursesByTeacher` o navega a `/docente/cursos`
- **THEN** el sistema consolida asignaturas titulares y colaboraciones en un mapa desduplicado con conteo de evaluaciones, habilitando buscador de texto, filtro por período (`period.ts`) y paginación de 6 tarjetas por página en `CoursesList.tsx`.

---

### Requirement: Asignación y Notificación de Gestores de Curso
El sistema DEBE (SHALL) permitir al docente titular incorporar co-docentes y ayudantes a través de su correo institucional registrado, notificándoles de inmediato.

#### Scenario: Asignación exitosa de un gestor
- **WHEN** el titular ingresa un correo institucional existente en `tabla_usuario` que no es el titular ni está previamente asignado
- **THEN** se inserta el registro en `tabla_gestor_curso` y se despacha un evento `GESTOR_ASIGNADO` al usuario mediante `NotificationService`.

#### Scenario: Intento de agregar al propio docente titular como gestor
- **WHEN** el usuario ingresa el correo del propio docente titular del curso
- **THEN** el sistema rechaza la operación informando que el usuario ya es el Docente Titular de la asignatura.

---

### Requirement: Revocación de Permisos de Gestores
El sistema DEBE (SHALL) permitir al titular o administrador revocar la asignación de un co-docente o ayudante sin alterar la cuenta global del usuario.

#### Scenario: Eliminación de gestor
- **WHEN** el titular solicita remover un gestor mediante su identificador en `tabla_gestor_curso`
- **THEN** se elimina el registro de la tabla pivote y el usuario pierde inmediatamente el acceso delegado al curso.

---

### Requirement: Gestión de la Lista Blanca de Estudiantes
El sistema DEBE (SHALL) permitir enrolar listas de estudiantes por ingreso manual o importación CSV/texto delimitado, exigiendo estrictamente el dominio `@alumnos.utalca.cl` en ambos canales, desplegando la nómina paginada y permitiendo volver a modalidad pública.

#### Scenario: Carga manual con validación estricta de dominio estudiantil
- **WHEN** el docente o administrador ingresa correos manualmente en `AddStudentsModal` y ejecuta `StudentAccessService.addAuthorizedEmails`
- **THEN** el sistema normaliza a minúsculas, acepta exclusivamente correos `@alumnos.utalca.cl`, rechaza o reporta correos de otros dominios, inserta los nuevos en `tabla_control_acceso` y devuelve `{ added, ignored, errors }`.

#### Scenario: Banner de solo lectura para colaboradores no titulares
- **WHEN** un co-docente o ayudante visualiza `StudentAccessManager` sin ser titular ni administrador
- **THEN** el sistema oculta los controles de edición y muestra un banner informativo indicando que solo el docente titular o un administrador puede modificar la lista blanca.

#### Scenario: Conversión de curso restringido a modalidad pública
- **WHEN** el docente titular o administrador presiona `"Hacer Público"` en `StudentAccessManager`
- **THEN** el sistema invoca `StudentAccessService.clearAccessList` eliminando todos los registros de `tabla_control_acceso` para el curso y habilitando el acceso público.

#### Scenario: Paginación de la tabla de estudiantes autorizados
- **WHEN** el curso posee más de 10 estudiantes autorizados en su lista de acceso
- **THEN** la tabla segmenta a 10 estudiantes por página mediante `usePagination` e integra controles de paginación en `TableFooter` sin alterar el scroll.

#### Scenario: Importación resiliente desde archivo CSV con columnas heterogéneas
- **WHEN** el docente carga un archivo CSV que contiene múltiples columnas (tales como RUT, nombres, matrículas, notas) y delimitadores variados (comas o puntos y comas)
- **THEN** el sistema analiza el archivo en el navegador, extrae todos los correos que contengan el patrón `@alumnos.utalca.cl` sin importar la posición de la columna, los desduplica y muestra una vista previa con el conteo de alumnos detectados.

#### Scenario: Ignorado estricto de celdas no estudiantiles o dominios ajenos
- **WHEN** el archivo CSV contiene celdas de texto arbitrario, números, encabezados o correos comerciales (ej. `@gmail.com`) o docentes (`@utalca.cl`)
- **THEN** el extractor ignora todo contenido que no corresponda al dominio de estudiantes `@alumnos.utalca.cl`, omitiéndolo silenciosamente sin abortar el procesamiento de los correos válidos.

#### Scenario: Confirmación y resumen tras la ingesta de archivo CSV
- **WHEN** el docente confirma la importación de la nómina detectada en el archivo CSV
- **THEN** el sistema enrola en lote los correos nuevos a la lista blanca del curso, preserva los preexistentes sin duplicar y retroalimenta al docente con el número de estudiantes agregados e ignorados.

### Requirement: Resolución Dinámica de Acceso Estudiantil
El sistema DEBE (SHALL) resolver el acceso al curso evaluando si la asignatura opera bajo modalidad pública o mediante lista blanca restrictiva.

#### Scenario: Acceso a curso en modalidad pública
- **WHEN** un estudiante ingresa a un curso que no posee ningún registro en `tabla_control_acceso`
- **THEN** el sistema determina que el curso es público y permite el acceso sin restricciones de matrícula.

#### Scenario: Bloqueo de estudiante no matriculado en curso restringido
- **WHEN** un estudiante cuyo correo no está registrado en `tabla_control_acceso` (ni es ayudante en `tabla_gestor_curso`) intenta ingresar a `/estudiante/curso/[id]`
- **THEN** la función `fn_puede_estudiante_acceder_curso` retorna `false` y `StudentCourseDetailView` presenta el estado genérico `"Curso no encontrado"`.

---

### Requirement: Visualización de Cursos y Ayudantías para Estudiantes
El sistema DEBE (SHALL) presentar a cada estudiante sus asignaturas ordenadas, destacando en primer lugar los cursos donde actúa como Ayudante de cátedra, permitiendo buscar por texto y filtrar por período académico ordenado cronológicamente con `comparePeriods`, y paginando la cuadrícula con reseteo automático a la página 1 ante cambios de filtro.

#### Scenario: Consulta de asignaturas del estudiante
- **WHEN** un estudiante carga su panel de cursos en `/estudiante/cursos`
- **THEN** el sistema lista las ayudantías con indicador prioritario `is_ayudante = true` seguidas por los cursos regulares en los que está matriculado o ha interactuado.

#### Scenario: Filtro por semestre o período académico en StudentCoursesView
- **WHEN** el estudiante selecciona un período específico en el selector de período de `StudentCoursesView.tsx` (cuyas opciones únicas se ordenan descendentemente mediante `comparePeriods`)
- **THEN** el listado muestra únicamente las asignaturas cuyo `periodo` coincide con la selección (combinado con el texto buscado), reseteando `usePagination` a la página 1 sin alterar el scroll.

#### Scenario: Estado vacío al combinar búsqueda y filtro de período sin coincidencias
- **WHEN** la combinación de `searchQuery` y `selectedPeriod` no produce asignaturas coincidentes
- **THEN** el sistema despliega un mensaje informativo de sin coincidencias junto a una acción para limpiar los filtros activos.

#### Scenario: Paginación de tarjetas de cursos del estudiante
- **WHEN** el estudiante está enrolado o participa en más de 6 asignaturas filtradas
- **THEN** la cuadrícula de cursos se pagina a 6 tarjetas por página utilizando el componente `ListPagination` y se reinicia a la página 1 cada vez que cambian `searchQuery` o `selectedPeriod`.

### Requirement: Resolución de Acceso a Asignaturas mediante Código QR
El sistema DEBE (SHALL) resolver el acceso mediante códigos QR y enlaces `/c/[id]`, validando modalidad pública, matrícula en lista blanca o membresía docente/gestor (`BUG-06`), sin insertar registros en `tabla_acceso` (tabla vinculada exclusivamente a evaluaciones).

#### Scenario: Escaneo de código QR en curso con acceso público
- **WHEN** un usuario escanea el código QR de un curso público (`/c/[id]?src=qr`)
- **THEN** la página `c/[id].astro` detecta `isPublic = true` y redirige directamente a `/estudiante/curso/[id]` sin escribir en `tabla_acceso`.

#### Scenario: Escaneo de código QR en curso restringido por usuario autorizado
- **WHEN** un estudiante matriculado en `tabla_control_acceso`, el docente titular, un gestor en `tabla_gestor_curso` o un `ADMIN` accede a `/c/[id]` de un curso restringido
- **THEN** el sistema valida su membresía o rol de gestión y redirige a `/estudiante/curso/[id]`.

#### Scenario: Intento de acceso a curso restringido por usuario no autorizado
- **WHEN** un usuario sin matrícula ni rol de gestión en el curso accede a `/c/[id]` de un curso restringido
- **THEN** el sistema bloquea la redirección mostrando un aviso de acceso restringido con opciones para cambiar de cuenta o volver al listado de cursos.

### Requirement: Aplicación Incremental y Validación de Migraciones
El sistema DEBE (SHALL) proveer un mecanismo automatizado para aplicar migraciones incrementales de base de datos en entornos de desarrollo sin reiniciar ni truncar los datos existentes, manteniendo los esquemas maestros estrictamente sincronizados.

#### Scenario: Ejecución de migración incremental en desarrollo
- **WHEN** se ejecuta el script `pnpm run db:migrate` en un entorno de desarrollo con datos existentes
- **THEN** el sistema aplica de forma idempotente las nuevas sentencias DDL y funciones RPC desde `backend/dev/migrations/*.sql` preservando los registros de cursos, evaluaciones y archivos sin necesidad de resetear la base de datos.

### Requirement: Acciones de Creación en Estados Vacíos Académicos
Las vistas de cursos y gestión de equipo DEBEN (SHALL) permitir al usuario autenticado con permisos iniciar la creación o adición correspondiente interactuando directamente sobre el mensaje central cuando no existen elementos registrados.

#### Scenario: Disparo de alta de curso desde estado vacío en CoursesList
- **WHEN** un docente accede a su catálogo de cursos y la lista se encuentra vacía
- **THEN** el mensaje central renderiza un elemento interactivo que al ser pulsado abre inmediatamente el modal de creación de curso.

#### Scenario: Disparo de alta de gestores desde estado vacío en GestoresManager
- **WHEN** un docente titular o administrador visualiza la nómina de gestores y no hay co-docentes o ayudantes asignados
- **THEN** el mensaje descriptivo de la sección vacía incluye un disparador interactivo que abre el modal para agregar colaboradores al curso.

## 5. Hallazgos de Auditoría y Deuda Técnica (Audit Log)

- [ ] **DEBT-CRS-01 (Consultas N+1 en Cursos de Estudiantes):** En `StudentService.getDiscoveredCourses`, para determinar cursos públicos se realizan consultas secuenciales a `tabla_acceso` y `tabla_control_acceso`. Se recomienda encapsular esta resolución en una función RPC en PostgreSQL para reducir latencia y viajes de red.
- [ ] **DEBT-CRS-02 (Paginación Server-Side en Lista de Acceso):** Aunque `StudentAccessManager` ya pagina a 10 estudiantes por página en el cliente vía `usePagination`, `StudentAccessService.getAccessListByCourse` aún recupera la totalidad de correos en una sola petición. Para cursos masivos, se difiere implementar paginación server-side con `.range()`.
- [ ] **DEBT-CRS-03 (Hard Delete vs Soft Delete de Cursos):** La eliminación de un curso (`CourseService.deleteCourse`) ejecuta un borrado físico en cascada de evaluaciones y archivos. Se sugiere incorporar una columna `activo BOOLEAN DEFAULT true` para permitir archivado histórico sin pérdida de evidencia académica.

---

## 6. Mapeo de Código Fuente (Code Map)

- **Servicios y Utilidades de Gestión Académica:**
  - [`frontend/src/services/academic/CourseService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/academic/CourseService.ts): CRUD de asignaturas, consolidación de cursos titulares/colaboradores y métricas de salud (`getCourseHealthMetrics`).
  - [`frontend/src/services/academic/GestorService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/academic/GestorService.ts): Asignación y revocación de co-docentes/ayudantes, matriz de permisos y notificación de equipo.
  - [`frontend/src/services/academic/StudentAccessService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/academic/StudentAccessService.ts): Matrícula masiva, lista blanca, `clearAccessList`, validación `@alumnos.utalca.cl` y estado público/restringido.
  - [`frontend/src/services/academic/StudentService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/academic/StudentService.ts): Portal del estudiante, `getDiscoveredCourses`, ayudantías y accesos.
  - [`frontend/src/core/utils/period.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/utils/period.ts): Cálculo, formateo y ordenamiento de períodos académicos (`YYYY-S`).
- **Componentes de Interfaz de Cursos:**
  - [`frontend/src/components/cursos/CoursesList.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/CoursesList.tsx): Grilla reactiva de asignaturas del docente con buscador, filtro por período y paginación a 6 tarjetas.
  - [`frontend/src/components/cursos/CourseCard.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/CourseCard.tsx): Tarjeta individual de asignatura para el catálogo docente.
  - [`frontend/src/components/cursos/CourseQrModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/CourseQrModal.tsx): Modal QR y proyección en aula para cursos (`/c/[id]?src=qr`).
  - [`frontend/src/components/cursos/CreateCourseModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/CreateCourseModal.tsx): Modal de alta de cursos.
  - [`frontend/src/components/cursos/EditCourseModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/EditCourseModal.tsx): Modal de modificación de datos de asignatura.
  - [`frontend/src/components/cursos/GestoresManager.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/GestoresManager.tsx): Administración de co-docentes y ayudantes.
  - [`frontend/src/components/cursos/AddGestorModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/AddGestorModal.tsx): Modal para incorporar co-docentes y ayudantes por correo.
  - [`frontend/src/components/cursos/StudentCoursesView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/StudentCoursesView.tsx): Vista del portal del estudiante.
  - [`frontend/src/components/cursos/StudentCourseDetailView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/StudentCourseDetailView.tsx): Vista de detalle de asignatura para estudiantes.
- **Componentes de Interfaz de Estudiantes:**
  - [`frontend/src/components/estudiantes/AddStudentsModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/estudiantes/AddStudentsModal.tsx): Ingesta manual y CSV de correos `@alumnos.utalca.cl` para matrícula.
  - [`frontend/src/components/estudiantes/StudentAccessManager.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/estudiantes/StudentAccessManager.tsx): Tabla paginada (10/pág.), control de lista blanca y botón `"Hacer Público"`.
- **Páginas y Rutas:**
  - [`frontend/src/pages/c/[id].astro`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/c/[id].astro): Resolución de acceso por QR/enlace directo a cursos.
  - `/docente/cursos`: Listado general de asignaturas del docente.
  - `/docente/curso/[id_curso]/gestores`: Panel de co-docentes y ayudantes.
  - `/docente/curso/[id_curso]/estudiantes`: Panel de nómina y lista blanca.
  - `/estudiante/cursos`: Portal de cursos y ayudantías para estudiantes.
  - `/estudiante/curso/[id]`: Ficha de asignatura para estudiante.
- **Base de Datos, Seguridad y Pruebas:**
  - [`backend/dev/schema.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/schema.sql): Tablas `tabla_curso`, `tabla_gestor_curso`, `tabla_control_acceso`, trigger `trg_validar_docente_curso` y funciones RPC.
  - [`backend/dev/rls_policies.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/rls_policies.sql): Políticas RLS endurecidas sobre `tabla_curso` (`SEC-04`), `tabla_gestor_curso` y `tabla_control_acceso`.
  - [`frontend/src/test/StudentAccessService.test.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/test/StudentAccessService.test.ts) y [`frontend/src/test/period.test.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/test/period.test.ts): Pruebas unitarias de lista blanca y períodos académicos.
