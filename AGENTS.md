# Reglas de Desarrollo y Buenas Prácticas del Proyecto SmartEval

## 1. Gestión de Paquetes Node.js
- En proyectos Node.js (frontend y scripts de la raíz), utilizar **siempre `pnpm`** en lugar de `npm` o `yarn`.

## 2. Sincronización Obligatoria de Migraciones de Base de Datos
- Cualquier cambio, corrección o nueva tabla/columna implementada en los archivos de migración incremental (`backend/dev/migrations/*.sql`) **debe reflejarse y mantenerse sincronizada** en los archivos de esquema maestro:
  1. [`backend/dev/schema.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/schema.sql): Para tablas, tipos enumerados, extensiones, índices y funciones RPC.
  2. [`backend/dev/rls_policies.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/rls_policies.sql): Para políticas de seguridad a nivel de fila (Row Level Security).
- **Razón técnica:** Los scripts operativos de inicialización y reinicio del entorno (`scripts/init-db.mjs` y `scripts/reset-db.mjs`) aplican de forma declarativa y directa estos esquemas maestros consolidados. Mantenerlos desincronizados provoca que nuevas instancias o entornos limpios (`pnpm run setup` / `pnpm run db:reset`) no incluyan las últimas capacidades del sistema.

## 3. Protocolo de Delegación a Subagentes

El Agente Principal (Orquestador) debe preservar la claridad y capacidad de su ventana de contexto evitando saturarla con trazas de compilación extensas, lecturas masivas de código o logs de terminal. Para ello, se establece el siguiente criterio de delegación:

### Criterio de Selección de Flujo
1. **Cambios puntuales y directos (Sin Plan previo):**
   - Cuando el usuario solicite directamente solucionar una tarea o corrección específica (ajustes atómicos en 1 o 2 archivos), el **Orquestador resuelve directamente** para maximizar la agilidad y evitar sobrecosto de delegación.
2. **Tareas complejas y requerimientos transversales (Con Plan previo):**
   - Cuando el usuario solicite un **Plan de Implementación** o se aborden épicas/fases de desarrollo:
     - El **Orquestador** diseña la solución, define el plan por fases, establece la arquitectura y contratos de datos, y efectúa la integración y commits finales.
     - Cada paquete de trabajo sustancial dentro de las fases se **delega a subagentes especializados**, ejecutándose en sus propios contextos aislados.

### Subagentes Especializados y sus Roles
- **`feature-developer`:** Implementación de componentes React, páginas Astro, endpoints FastAPI y servicios TypeScript. Cuenta con herramientas completas de lectura, escritura y ejecución de comandos (`pnpm`).
- **`qa-tester`:** Creación y ejecución de suites de pruebas (Playwright E2E, Vitest, Pytest), validando caminos críticos y casos límite en segundo plano.
- **`performance-optimizer`:** Detección de cuellos de botella en consultas SQL (Postgres/Supabase), reducción de bundle size en Astro/Vite y optimización de renderizado.
- **`software-architect`:** Auditoría de arquitectura limpia, desacoplamiento, consistencia de tipos TypeScript y modelos de datos.
- **`ui-ux-auditor`:** Auditoría de accesibilidad (WCAG), consistencia del sistema de diseño (Tailwind CSS, estados de carga y vacíos) y ergonomía visual para docentes y estudiantes.

### Protocolo de Handoff (Entrega y Retorno)
1. **Instrucción de delegación:** El orquestador proporciona contexto concreto, archivos objetivo, restricciones mandatorias (uso exclusivo de `pnpm`, sin editar LaTeX) y criterios de aceptación verificables.
2. **Reporte condensado:** El subagente ejecuta de forma autónoma y devuelve un resumen conciso con los archivos modificados, decisiones clave y el resultado de la verificación técnica (tests/build).



## 4. Gestión de Especificaciones y Seguimiento con OpenSpec

Para mantener una fuente de verdad viva y trazable sin saturar el contexto de los agentes, se utiliza **OpenSpec** (`openspec/`):

### Estructura de Directorios
- `openspec/specs/<capacidad>/spec.md`: Especificaciones del sistema en estado vivo (Living Specs). Representan el comportamiento actual documentado.
- `openspec/changes/<nombre-cambio>/`: Cambios en desarrollo (Delta Specs). Contienen:
  - `proposal.md`: Justificación, impacto y capacidades agregadas o modificadas.
  - `design.md`: Decisiones arquitectónicas, contratos de interfaces y diagramas Mermaid.
  - `tasks.md`: Lista secuencial de tareas asignables a subagentes.
  - `specs/<capacidad>/spec.md`: Deltas (`ADDED`, `MODIFIED`, `REMOVED`) con escenarios `WHEN ... THEN ...`.
- `openspec/changes/archive/`: Historial auditable de cambios implementados y completados.

### Flujo de Trabajo para Nuevas Funcionalidades o Refactorizaciones
1. **Auditoría / Retrofitting (Código Existente):** Antes de modificar un módulo existente sin especificación, el subagente `software-architect` documenta su comportamiento actual (`spec.md`) reflejando la realidad técnica y sus invariantes.
2. **Propuesta de Cambio (Delta):** Se inicializa el cambio en `openspec/changes/<nombre-cambio>/` usando las herramientas de OpenSpec.
3. **Implementación:** `feature-developer` y `qa-tester` ejecutan exclusivamente las tareas de `tasks.md` respetando los contratos del delta.
4. **Validación y Archivador:** Tras verificar con tests, se ejecuta `pnpm openspec archive <nombre-cambio>` para sincronizar automáticamente las especificaciones maestras en `openspec/specs/`.
