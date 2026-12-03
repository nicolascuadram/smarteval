# Delta de Especificación: `teacher-cockpit`

## ADDED Requirements

### Requirement: Limpieza de Contratos Huérfanos del Cockpit
El módulo DEBE (SHALL) mantener sus contratos TypeScript libres de interfaces huérfanas sin consumidores, eliminando `EvaluationPedagogicalHealth` de `frontend/src/core/types/database.types.ts` (`TECH-01`).

#### Scenario: Ausencia de EvaluationPedagogicalHealth en tipos de dominio
- **WHEN** se inspecciona `frontend/src/core/types/database.types.ts` tras la remediación
- **THEN** la interfaz `EvaluationPedagogicalHealth` no está definida y el proyecto compila sin referencias rotas.
