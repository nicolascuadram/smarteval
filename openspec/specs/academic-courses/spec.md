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
  - `nombre VARCHAR(100) NOT NULL`, `descripcion VARCHAR(200) NOT NULL`.
  - `codigo VARCHAR(50)` (opcional, nullable), `periodo VARCHAR(20) NOT NULL`.
  - `ref_docente UUID NOT NULL REFERENCES public.tabla_usuario(id) ON DELETE RESTRICT`.
  - `CONSTRAINT uq_curso_periodo UNIQUE (codigo, periodo)`.
- **`public.tabla_gestor_curso`:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`.
  - `ref_usuario UUID NOT NULL REFERENCES public.tabla_usuario(id) ON DELETE CASCADE`.
  - `ref_curso UUID NOT NULL REFERENCES public.tabla_curso(id) ON DELETE CASCADE`.
  - `CONSTRAINT uq_usuario_curso UNIQUE (ref_usuario, ref_curso)`.
- **`public.tabla_control_acceso`:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`.
  - `ref_curso UUID NOT NULL REFERENCES public.tabla_curso(id) ON DELETE CASCADE`.
  - `correo_autorizado VARCHAR(255) NOT NULL`.
  - `CONSTRAINT uq_control_curso_correo UNIQUE (ref_curso, correo_autorizado)`.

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
    CheckEmail -- "No figura" --> DeniegaAcceso["Acceso Denegado (403 / Redirección)"]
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

#### Scenario: Listado unificado sin duplicados
- **WHEN** un docente solicita sus cursos mediante `CourseService.getCoursesByTeacher`
- **THEN** el sistema consulta sus asignaturas titulares y sus asignaciones en `tabla_gestor_curso`, fusionándolas en un mapa desduplicado con el conteo de evaluaciones asociadas.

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
El sistema DEBE (SHALL) proveer capacidades para enrolar listas de estudiantes tanto por ingreso manual como mediante la importación de archivos CSV y texto delimitado, aplicando una extracción resiliente de correos institucionales de alumnos (`@alumnos.utalca.cl`) y desplegando la nómina en una tabla paginada.

#### Scenario: Carga masiva con correos válidos y repetidos
- **WHEN** el docente envía una lista de correos con espacios, mayúsculas y algunos correos previamente existentes
- **THEN** el sistema normaliza cada correo a minúsculas, inserta exclusivamente los nuevos registros en `tabla_control_acceso` y devuelve el resumen `{ added, ignored, errors }`.

#### Scenario: Paginación de la tabla de estudiantes autorizados
- **WHEN** el curso posee más de 10 estudiantes autorizados en su lista de acceso
- **THEN** la tabla segmenta a 10 estudiantes por página e integra controles de paginación en `TableFooter` que permiten navegar sin alterar el scroll.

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
- **WHEN** un estudiante cuyo correo no está registrado en `tabla_control_acceso` intenta ingresar a un curso restringido
- **THEN** la función `fn_puede_estudiante_acceder_curso` retorna `false` y el portal estudiantil deniega la visualización del curso.

---

### Requirement: Visualización de Cursos y Ayudantías para Estudiantes
El sistema DEBE (SHALL) presentar a cada estudiante sus asignaturas ordenadas, destacando en primer lugar los cursos donde actúa como Ayudante de cátedra y paginando la cuadrícula para evitar scrolls extensos.

#### Scenario: Consulta de asignaturas del estudiante
- **WHEN** un estudiante carga su panel de cursos en `/estudiante/cursos`
- **THEN** el sistema lista las ayudantías con indicador prioritario `is_ayudante = true` seguidas por los cursos regulares en los que está matriculado o ha interactuado.

#### Scenario: Paginación de tarjetas de cursos del estudiante
- **WHEN** el estudiante está enrolado o participa en más de 6 asignaturas
- **THEN** la cuadrícula de cursos se pagina a 6 tarjetas por página utilizando el componente `ListPagination`.

### Requirement: Acceso y Auditoría de Asignaturas mediante Código QR
El sistema DEBE (SHALL) resolver el acceso de estudiantes mediante códigos QR y enlaces `/c/[id_curso]`, aplicando las reglas de visibilidad pública o restringida y auditando el ingreso.

#### Scenario: Escaneo de código QR en curso con acceso público
- **WHEN** un estudiante escanea el código QR de un curso público
- **THEN** el sistema concede el acceso a la vista del curso y registra la interacción en `tabla_acceso` asociando `ref_curso`, `ref_usuario` y `tipo_acceso = 'QR_SCAN'`.

#### Scenario: Escaneo de código QR en curso restringido por estudiante autorizado
- **WHEN** un estudiante registrado escanea el QR de un curso privado y su correo institucional figura en `tabla_control_acceso`
- **THEN** el sistema valida satisfactoriamente su membresía y le redirige a la vista del curso registrando el acceso.

#### Scenario: Intento de acceso a curso restringido por estudiante no matriculado
- **WHEN** un usuario escanea el código QR de un curso privado pero su correo no figura en `tabla_control_acceso`
- **THEN** el sistema bloquea el acceso mostrando un mensaje claro de que no se encuentra matriculado en dicha asignatura.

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

## 6. Hallazgos de Auditoría y Deuda Técnica (Audit Log)

- [ ] **DEBT-CRS-01 (Consultas N+1 en Cursos de Estudiantes):** En `StudentService.getStudentCourses`, para determinar cursos públicos se realizan consultas secuenciales a `tabla_acceso` y `tabla_control_acceso`. Se recomienda encapsular esta resolución en una función RPC en PostgreSQL para reducir latencia y viajes de red.
- [ ] **DEBT-CRS-02 (Falta de Paginación en Lista de Acceso):** `StudentAccessService.getAccessListByCourse` recupera la totalidad de correos autorizados en una sola petición. Para cursos masivos (+300 estudiantes), debe implementarse paginación o virtualización en el cliente.
- [ ] **DEBT-CRS-03 (Hard Delete vs Soft Delete de Cursos):** La eliminación de un curso (`CourseService.deleteCourse`) ejecuta un borrado físico en cascada de evaluaciones y archivos. Se sugiere incorporar una columna `activo BOOLEAN DEFAULT true` para permitir archivado histórico sin pérdida de evidencia académica.

---

## 7. Mapeo de Código Fuente (Code Map)

- **Servicios de Gestión Académica:**
  - [`frontend/src/services/academic/CourseService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/academic/CourseService.ts): CRUD de asignaturas y consolidación de cursos titulares/colaboradores.
  - [`frontend/src/services/academic/GestorService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/academic/GestorService.ts): Asignación y revocación de co-docentes/ayudantes, matriz de permisos y notificación de equipo.
  - [`frontend/src/services/academic/StudentAccessService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/academic/StudentAccessService.ts): Matrícula masiva, lista blanca, verificación de estado público/restringido.
  - [`frontend/src/services/academic/StudentService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/academic/StudentService.ts): Portal del estudiante, consulta de cursos matriculados, ayudantías y accesos.
- **Componentes de Interfaz de Cursos:**
  - [`frontend/src/components/cursos/CoursesList.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/CoursesList.tsx): Grilla reactiva de asignaturas del docente.
  - [`frontend/src/components/cursos/CreateCourseModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/CreateCourseModal.tsx): Modal de alta de cursos.
  - [`frontend/src/components/cursos/EditCourseModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/EditCourseModal.tsx): Modal de modificación de datos de asignatura.
  - [`frontend/src/components/cursos/GestoresManager.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/GestoresManager.tsx): Administración de co-docentes y ayudantes.
  - [`frontend/src/components/cursos/StudentCoursesView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/StudentCoursesView.tsx): Vista del portal del estudiante.
- **Componentes de Interfaz de Estudiantes:**
  - [`frontend/src/components/estudiantes/AddStudentsModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/estudiantes/AddStudentsModal.tsx): Ingesta masiva de correos para matrícula.
  - [`frontend/src/components/estudiantes/StudentAccessManager.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/estudiantes/StudentAccessManager.tsx): Tabla y control de la lista blanca del curso.
- **Páginas y Rutas:**
  - `/docente/cursos`: Listado general de asignaturas del docente.
  - `/docente/curso/[id_curso]/gestores`: Panel de co-docentes y ayudantes.
  - `/docente/curso/[id_curso]/estudiantes`: Panel de nómina y lista blanca.
  - `/estudiante/cursos`: Portal de cursos y ayudantías para estudiantes.
  - `/estudiante/curso/[id]`: Ficha de asignatura para estudiante.
- **Base de Datos y Seguridad:**
  - [`backend/dev/schema.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/schema.sql): Tablas `tabla_curso`, `tabla_gestor_curso`, `tabla_control_acceso` y funciones RPC.
  - [`backend/dev/rls_policies.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/rls_policies.sql): Políticas RLS basadas en `fn_es_titular_o_admin_curso` y `fn_puede_ver_gestores_curso`.
