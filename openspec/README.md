# OpenSpec en SmartEval

Este directorio contiene las especificaciones formales y el seguimiento del estado del proyecto **SmartEval**, utilizando el estándar **Spec-Driven Development (SDD)** adaptado para bases de código existentes.

## Estructura de Directorios

- **`config.yaml` (Configuración Global y Contexto):**
  - Define el esquema `spec-driven`, el stack tecnológico oficial, las reglas críticas para agentes de IA y las directrices por tipo de artefacto (`proposal`, `design`, `tasks`).
- **`specs/` (Living Specs - Fuente de Verdad):**
  - Contiene las especificaciones vivas de cada módulo o capacidad del sistema en `specs/<capacidad>/spec.md`.
  - Describe el comportamiento real validado, los contratos de datos, las invariantes críticas y la deuda técnica identificada.
- **`changes/` (Delta Specs - Cambios en Curso):**
  - Cada funcionalidad, corrección o refactorización activa vive en su propia subcarpeta: `changes/<nombre-del-cambio>/`.
  - Contiene:
    - `proposal.md`: Justificación, impacto y qué cambia.
    - `design.md`: Decisiones arquitectónicas, diagramas y contratos de interfaces.
    - `tasks.md`: Desglose secuencial de tareas asignadas a subagentes.
    - `specs/<capacidad>/spec.md`: Deltas (`ADDED`, `MODIFIED`, `REMOVED`) con formato `WHEN ... THEN ...`.
- **`changes/archive/` (Historial Auditable):**
  - Registro de cambios completados y archivados.

## Comandos Operativos

Los comandos se ejecutan a través de `pnpm` desde la raíz del proyecto:

```bash
# Ver estado general y cambios activos
pnpm openspec list
pnpm openspec status

# Listar las especificaciones vivas de los módulos
pnpm openspec list --specs

# Inspeccionar el detalle de un cambio o especificación
pnpm openspec show <nombre-del-cambio-o-spec>
pnpm openspec view

# Validar integridad de las especificaciones y cambios
pnpm openspec validate
pnpm openspec validate --specs

# Verificar salud general de la configuración de OpenSpec
pnpm openspec doctor

# Archivar un cambio completado (actualiza automáticamente specs/)
pnpm openspec archive <nombre-del-cambio>
```

## Reglas para Agentes de IA

1. **Contexto Aislado:** Al trabajar en una tarea, los agentes solo deben consumir la carpeta del cambio activo (`changes/<cambio>/`) y las especificaciones vivas referenciadas en `specs/`, evitando cargar el repositorio completo en su contexto.
2. **Respeto a las Invariantes:** Ningún cambio de implementación puede violar las invariantes documentadas en las especificaciones del módulo.
3. **Mantenimiento Continuo:** Cualquier modificación en la arquitectura o contratos debe reflejarse en los deltas del cambio antes de modificarse en el código.
