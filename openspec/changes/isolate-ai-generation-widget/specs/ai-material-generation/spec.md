# Spec Delta: ai-material-generation

## MODIFIED Requirements

### Requirement: Persistencia Reactiva de Trabajos Activos en el Navegador
El sistema DEBE (SHALL) preservar los trabajos de generación en el almacenamiento local asociándolos al identificador del usuario autenticado para resistir cambios de ruta y recargas de página, purgando o aislando el estado ante el término de sesión.

#### Scenario: Recarga de página con generación en curso
- **WHEN** el usuario recarga la pestaña mientras se ejecuta un trabajo de IA
- **THEN** la tienda reactiva hidrata los trabajos desde `localStorage`, restaura el widget flotante con los segundos acumulados y reanuda la escucha de eventos.

#### Scenario: Cierre de sesión y purga de trabajos
- **WHEN** el docente cierra sesión voluntariamente o la sesión expira
- **THEN** el sistema detiene los temporizadores de sondeo en segundo plano, limpia los trabajos activos en memoria y purga los registros de generación en el almacenamiento local.

## ADDED Requirements

### Requirement: Restricción Contextual y Aislamiento de Visibilidad de AiGenerationWidget
El componente `AiGenerationWidget` DEBE (SHALL) renderizarse única y exclusivamente cuando el usuario se encuentre en una ruta docente autenticado con el rol `DOCENTE`, desplegando solo los trabajos vinculados al identificador del docente activo.

#### Scenario: Navegación fuera de vistas docentes
- **WHEN** un docente con generaciones activas o finalizadas navega hacia una ruta no docente (como `/admin`, `/estudiante`, `/auth` o la página de inicio)
- **THEN** el widget se oculta de forma inmediata en el DOM sin interrumpir las tareas en segundo plano.

#### Scenario: Usuario con rol no docente o sesión no autenticada
- **WHEN** la aplicación es visualizada por un usuario sin autenticar o con rol `ADMIN` o `ESTUDIANTE`
- **THEN** el widget evalúa el rol de la sesión y no se renderiza bajo ninguna circunstancia, impidiendo la exposición de trabajos de otros usuarios.

#### Scenario: Filtrado por pertenencia de usuario
- **WHEN** un docente inicia sesión y consulta sus vistas docentes
- **THEN** el widget despliega exclusivamente aquellos trabajos cuyo `userId` coincida con el identificador del docente autenticado.
