# Design: Vistas de Inicio del Docente y Repositorio Destacado

## Context
Actualmente, la navegación docente carece de paneles panorámicos en sus tres niveles jerárquicos (Global, Curso y Evaluación), derivando las rutas de "Inicio" a subpáginas específicas. Asimismo, la vista de evaluación para estudiantes no jerarquiza los materiales pedagógicos esenciales (prueba y pauta), y los períodos de curso carecen de un formato estructurado.

Este diseño define la arquitectura técnica para habilitar los tres tableros de inicio, soportar materiales destacados a nivel de base de datos con restricciones de integridad, proveer un selector dinámico de períodos y habilitar códigos QR a nivel de curso con su respectivo guardián de acceso.

## Goals / Non-Goals

**Goals:**
- Implementar los tres tableros de mando jerárquicos: `DocenteInicioView.tsx` (`/docente`), `CursoInicioView.tsx` (`/docente/curso/[id_curso]`) y `EvaluacionInicioView.tsx` (`/docente/curso/[id_curso]/evaluacion/[id_evaluacion]`).
- Reubicar la tabla de gestión de archivos en `/docente/curso/[id_curso]/evaluacion/[id_evaluacion]/archivos`.
- Añadir la columna `es_destacado` en `tabla_archivo` respaldada por un índice único parcial por evaluación y tipo pedagógico.
- Reestructurar el repositorio estudiantil `/e/[id]` incorporando Hero Cards prioritarias para el Documento e Instrumento oficiales destacados.
- Estandarizar el selector de períodos académicos (`YYYY-S`) en creación y edición de cursos.
- Implementar el generador de QR de curso, la ruta `/c/[id]` y el guardián de autorización/auditoría correspondiente.

**Non-Goals:**
- No incluye un simulador de vista de estudiante para el docente (descartado explícitamente para evitar discrepancias de renderizado entre dispositivos).
- No altera estilos, fuentes ni selectores relacionados con el renderizado matemático KaTeX.

## Decisions

### 1. Integridad de Archivos Destacados mediante Índice Parcial en PostgreSQL
- **Decisión:** Implementar un índice único parcial en PostgreSQL:
  ```sql
  CREATE UNIQUE INDEX IF NOT EXISTS idx_archivo_destacado_unico 
  ON public.tabla_archivo (ref_evaluacion, tipo_documento) 
  WHERE es_destacado = true AND tipo_documento IN ('DOCUMENTO', 'INSTRUMENTO');
  ```
- **Razón:** Garantiza a nivel de base de datos que jamás coexistan dos documentos oficiales ni dos instrumentos oficiales destacados para la misma evaluación, evitando inconsistencias ante accesos concurrentes.
- **Alternativa descartada:** Validación puramente en memoria en el cliente o backend, susceptible a condiciones de carrera (*race conditions*).

### 2. Extensión Polimórfica de `tabla_acceso` para Cursos y Evaluaciones
- **Decisión:** Hacer opcional `ref_evaluacion` en `tabla_acceso` y agregar la columna `ref_curso UUID REFERENCES public.tabla_curso(id) ON DELETE CASCADE` con restricción `CHECK (ref_evaluacion IS NOT NULL OR ref_curso IS NOT NULL)`.
- **Razón:** Reutiliza el pipeline existente de auditoría y métricas de escaneo (`QR_SCAN` vs. `DIRECT_LINK`) sin crear tablas redundantes de acceso a nivel de curso.
- **Alternativa descartada:** Crear una nueva tabla `tabla_acceso_curso`, duplicando lógica de persistencia y consultas analíticas.

### 3. Rutas Canónicas Limpias para el Hub Docente
- **Decisión:** Emplear las rutas raíz de cada segmento (`/docente`, `/docente/curso/[id_curso]`, `/docente/curso/[id_curso]/evaluacion/[id_evaluacion]`) para las vistas de inicio, y ubicar la gestión detallada de archivos en `/docente/curso/[id_curso]/evaluacion/[id_evaluacion]/archivos`.
- **Razón:** Representa una jerarquía RESTful intuitiva donde la raíz de cada entidad es su resumen/cockpit y las subrutas contienen las acciones especializadas.

### 4. Generación Dinámica de Períodos Académicos (`YYYY-S`)
- **Decisión:** Implementar una utilidad `getAvailablePeriods(currentDate: Date = new Date()): string[]` que genera los períodos semestrales desde el año anterior ($Y-1$) hasta el año siguiente ($Y+1$), ordenados de más reciente a más antiguo (ej. `2027-2`, `2027-1`, `2026-2`, `2026-1`, `2025-2`, `2025-1`), preservando además el valor existente del curso si se trata de un registro histórico fuera de rango.

## Architecture & Data Flow

### Diagrama Jerárquico de Vistas y Flujos de Navegación
```mermaid
flowchart TD
    subgraph DocenteNavigation["Navegación Docente"]
        GlobalInicio["Inicio Global (/docente)"]
        GlobalCursos["Cursos (/docente/cursos)"]
        GlobalMetricas["Métricas (/docente/metricas)"]
        
        CourseInicio["Inicio Curso (/docente/curso/[id])"]
        CourseEvals["Evaluaciones (/docente/curso/[id]/evaluaciones)"]
        CourseStudents["Estudiantes (/docente/curso/[id]/estudiantes)"]
        CourseManagers["Gestores (/docente/curso/[id]/gestores)"]
        
        EvalInicio["Inicio Evaluación (/docente/curso/[id]/evaluacion/[eval_id])"]
        EvalArchivos["Archivos (/docente/curso/[id]/evaluacion/[eval_id]/archivos)"]
        EvalPlantillas["Plantillas (/docente/curso/[id]/evaluacion/[eval_id]/plantillas)"]
        EvalIA["Generar con IA (/docente/curso/[id]/evaluacion/[eval_id]/generar-ia)"]
    end

    GlobalInicio --> CourseInicio
    CourseInicio --> EvalInicio
    GlobalCursos -.-> CourseInicio
    CourseEvals -.-> EvalInicio
```

### Flujo de Acceso y Auditoría con Código QR de Curso
```mermaid
sequenceDiagram
    autonumber
    actor Estudiante
    participant Navegador as Navegador Estudiante
    participant PaginaPublica as /c/[id] (SSR Astro)
    participant AccessService as StudentAccessService
    participant BD as PostgreSQL (Supabase)

    Estudiante->>Navegador: Escanea QR de Curso (?src=qr)
    Navegador->>PaginaPublica: GET /c/[id]?src=qr
    PaginaPublica->>AccessService: isCoursePublic(courseId)
    alt Curso Público
        AccessService-->>PaginaPublica: true
        PaginaPublica->>BD: INSERT tabla_acceso (ref_curso, ref_usuario, tipo_acceso='QR_SCAN')
        PaginaPublica-->>Navegador: Renderiza vista del curso (/estudiante/curso/[id])
    else Curso Restringido
        AccessService-->>PaginaPublica: false
        PaginaPublica->>AccessService: checkAccess(courseId, user.email)
        alt Usuario Autorizado en Lista Blanca
            AccessService-->>PaginaPublica: true
            PaginaPublica->>BD: INSERT tabla_acceso (ref_curso, ref_usuario, tipo_acceso='QR_SCAN')
            PaginaPublica-->>Navegador: Renderiza vista del curso
        else Usuario No Autorizado o No Autenticado
            AccessService-->>PaginaPublica: false
            PaginaPublica-->>Navegador: Muestra pantalla 403 (Acceso Restringido al Curso)
        end
    end
```

## Contratos de Interfaces y Esquemas

### 1. Extensión de Tipos TypeScript (`database.types.ts`)
```typescript
export interface Archivo {
    id: string;
    ref_evaluacion: string;
    ref_gestor: string;
    nombre: string;
    tipo_mime: string;
    storage_path: string;
    tipo_documento: TipoDocumentoAcademico; // 'DOCUMENTO' | 'INSTRUMENTO' | 'APOYO'
    origen: OrigenDocumento;
    qr_inyectado: boolean;
    estado_visibilidad: EstadoVisibilidadArchivo;
    es_destacado: boolean; // NUEVO
    fecha_disponibilidad?: string | null;
    datos_plantilla?: any | null;
    es_contexto_ia: boolean;
    estado_indexacion: EstadoIndexacion;
    created_at: string;
    updated_at: string;
}

export interface AccesoRecord {
    id: string;
    ref_evaluacion?: string | null; // MODIFICADO (ahora opcional)
    ref_curso?: string | null;      // NUEVO
    ref_usuario: string | null;
    tipo_acceso: TipoAcceso;        // 'QR_SCAN' | 'DIRECT_LINK'
    created_at: string;
}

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

export interface EvaluationPedagogicalHealth {
    officialDocument: Archivo | null;
    officialInstrument: Archivo | null;
    supportFilesCount: number;
    hasDocument: boolean;
    hasInstrument: boolean;
}
```

### 2. Migración SQL (`018_archivo_destacado_y_acceso_curso.sql`)
```sql
-- 1. Agregar es_destacado en tabla_archivo
ALTER TABLE public.tabla_archivo 
ADD COLUMN IF NOT EXISTS es_destacado BOOLEAN NOT NULL DEFAULT false;

-- 2. Índice único parcial para garantizar 1 Documento y 1 Instrumento destacado por evaluación
CREATE UNIQUE INDEX IF NOT EXISTS idx_archivo_destacado_unico 
ON public.tabla_archivo (ref_evaluacion, tipo_documento) 
WHERE es_destacado = true AND tipo_documento IN ('DOCUMENTO', 'INSTRUMENTO');

-- 3. Modificar tabla_acceso para admitir accesos a nivel de curso
ALTER TABLE public.tabla_acceso 
ALTER COLUMN ref_evaluacion DROP NOT NULL;

ALTER TABLE public.tabla_acceso 
ADD COLUMN IF NOT EXISTS ref_curso UUID REFERENCES public.tabla_curso(id) ON DELETE CASCADE;

-- 4. Constraint para garantizar que exista al menos una referencia de destino
ALTER TABLE public.tabla_acceso 
DROP CONSTRAINT IF EXISTS chk_acceso_destino;

ALTER TABLE public.tabla_acceso 
ADD CONSTRAINT chk_acceso_destino 
CHECK (ref_evaluacion IS NOT NULL OR ref_curso IS NOT NULL);

-- 5. Índice de consulta para accesos de curso
CREATE INDEX IF NOT EXISTS idx_accesos_curso_fecha 
ON public.tabla_acceso(ref_curso, created_at DESC) 
WHERE ref_curso IS NOT NULL;
```

## Risks / Trade-offs

- **[Riesgo: Condición de carrera al alternar archivos destacados]**
  → *Mitigación:* Se implementa un método atómico `FileService.setFeaturedFile(fileId, evalId, tipoDoc)` que primero desmarca cualquier archivo existente con `es_destacado = true` para esa tupla `(ref_evaluacion, tipo_documento)` en una sola transacción o RPC, antes de marcar el nuevo archivo, satisfaciendo el índice parcial.
- **[Riesgo: Asignaturas históricas con períodos no estándar]**
  → *Mitigación:* Si un curso a editar posee un período distinto al rango dinámico generado, la función constructora del selector preserva e inserta el valor actual como primera opción seleccionada para no romper la experiencia ni corromper datos históricos.
- **[Riesgo: Anti-patrones visuales o incompatibilidades estéticas]**
  → *Mitigación:* Cumplir estrictamente con el sistema de diseño (`DESIGN.md`), paleta Azul UTalca (`#004AC6`), tipografías autorizadas y validar con `pnpm run design:detect`.
