# Design: Estados Vacíos Accionables e Interactivos

## Context

Véase `proposal.md` para la motivación. Actualmente, varios componentes del frontend muestran estados vacíos informativos cuando no hay registros disponibles (cursos, evaluaciones, archivos, gestores de curso, docentes). Aunque estos mensajes orientan sobre la acción sugerida (ej. *"Haz clic en Crear Nuevo Curso"*), los textos son planos y carecen de interactividad directa. Cuando un usuario nuevo interactúa instintivamente haciendo clic en el centro del estado vacío, el sistema no responde, lo que genera confusión e interrumpe el flujo de incorporación (onboarding).

## Goals / Non-Goals

**Goals:**
- Extender la interfaz `TableEmptyStateProps` para que `description` admita `React.ReactNode`, facilitando la inyección de elementos interactivos (`<button>` o `<a>`).
- Transformar los mensajes informativos de estados vacíos en disparadores interactivos mediante enlaces o botones semánticos en color primario institucional (`text-primary hover:underline`), manteniendo una estética sobria y sin alterar la diagramación general.
- Cobertura exhaustiva en los 7 componentes auditados: `CoursesList`, `EvaluationsTable`, `FilesTable`, `GestoresManager`, `DocentesList`, `DocenteInicioView` y `CursoInicioView`.
- Cumplimiento de accesibilidad WCAG 2.1 AA (indicadores de foco, interacción mediante teclado Enter/Espacio, atributo explícito `type="button"`).

**Non-Goals:**
- No se reemplazarán ni eliminarán los botones principales existentes en la cabecera de las vistas (ej. `+ Crear Curso`, `+ Crear Evaluación`). El disparador en el estado vacío actúa como un atajo complementario.
- No se añadirán nuevos endpoints, modelos de datos ni migraciones de base de datos.
- No se rediseñará el contenedor ni la estructura de las tablas o tarjetas.

## Decisions

### 1. Flexibilización de `TableEmptyStateProps.description` a `React.ReactNode`
- **Decisión:** Modificar `description?: string;` a `description?: React.ReactNode;` en `frontend/src/components/ui/Table.tsx`.
- **Racional:** Permite que cualquier tabla del sistema pueda incluir texto enriquecido, enlaces o botones interactivos directamente dentro del párrafo descriptivo existente, manteniendo retrocompatibilidad absoluta con invocaciones que pasen strings simples.
- **Alternativas consideradas:**
  - *Usar únicamente la propiedad `action`*: Renderiza un bloque secundario debajo del texto, ocupando más espacio vertical y alterando la armonía visual compacta de las tablas.

### 2. Disparadores en línea mediante `<button type="button">` accesibles
- **Decisión:** Emplear elementos semánticos `<button type="button">` con clases Tailwind:
  `text-primary font-semibold hover:underline focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-1 rounded cursor-pointer`
- **Racional:** Ofrece affordance claro de interactividad ("Crea tu primera evaluación") sin sobrecargar visualmente el estado vacío. El uso de `type="button"` evita comportamientos anómalos de envío de formularios y respeta las heurísticas de Impeccable y `DESIGN.md`.

### 3. Diagrama de Interacción en Estado Vacío

```mermaid
sequenceDiagram
    actor Docente as Usuario Docente
    participant View as Tabla / Grid (Estado Vacío)
    participant Modal as Modal de Creación / Carga

    Docente->>View: Accede a vista sin registros
    View-->>Docente: Muestra TableEmptyState con texto resaltado
    Docente->>View: Clic en texto resaltado ("Crea tu primer curso")
    View->>Modal: Invoca setState (ej. setIsCreateOpen(true))
    Modal-->>Docente: Despliega formulario de creación inmediatamente
```

## Risks / Trade-offs

- **[Riesgo de foco / teclado]**: Un botón sin estilos de foco puede ser invisible en navegación por teclado.
  - *Mitigación*: Se incorporan anillos de foco visibles (`focus:ring-2 focus:ring-primary focus:ring-offset-1`).
- **[Riesgo de permisos no verificados]**: Disparar modales de creación en vistas donde el usuario actual es de solo lectura (ej. estudiante en tabla de evaluaciones o archivos).
  - *Mitigación*: Condicionar la interactividad a los flags de permiso (`canManage`, `isTitular`, etc.). Si el usuario no tiene permisos de edición, se muestra texto plano estático informativo.
