# Spec Delta: ai-material-generation

## MODIFIED Requirements

### Requirement: Persistencia Reactiva de Trabajos Activos en el Navegador
El sistema DEBE (SHALL) preservar los trabajos de generación en el almacenamiento local asociándolos al identificador del usuario docente autenticado para resistir cambios de ruta, recargas de página y cierres de sesión, aislando el estado reactivo en memoria durante el cierre de sesión y rehidratando y sincronizando automáticamente el estado de los trabajos al volver a iniciar sesión.

#### Scenario: Recarga de página con generación en curso
- **WHEN** el usuario docente recarga la pestaña mientras se ejecuta un trabajo de IA
- **THEN** la tienda reactiva hidrata los trabajos del docente desde `localStorage`, restaura el widget flotante con los segundos acumulados y reanuda la escucha de eventos o sondeo de respaldo.

#### Scenario: Cierre de sesión y preservación no destructiva
- **WHEN** el docente cierra sesión voluntariamente o la sesión expira
- **THEN** el sistema detiene los temporizadores de sondeo en segundo plano y desvincula los trabajos activos de la memoria reactiva del navegador (`resetActiveGenerationsMemory`), conservando los registros asociados al `userId` en el almacenamiento local sin destruirlos.

#### Scenario: Inicio de sesión de docente y rehidratación sincronizada
- **WHEN** un docente autenticado con rol `DOCENTE` inicia sesión o recarga su perfil
- **THEN** el sistema invoca `hydrateUserAiGenerations(userId)`, recupera del almacenamiento local los trabajos correspondientes a su identidad, consulta `/api/generate/status` para aquellos trabajos que hayan finalizado mientras estuvo desconectado, actualiza su estado a `COMPLETADO` o `ERROR` y despliega el widget con la información vigente y botones de acceso al editor.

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

### Requirement: Emisión Autónoma y Desacoplada de Notificaciones de Generación
El microservicio de IA (`ai-service`) DEBE (SHALL) emitir directamente las notificaciones de generación hacia `tabla_notificacion` al persistir los resultados en base de datos, garantizando la entrega de alertas con independencia del estado de conexión, sesión activa o pestaña abierta del docente.

#### Scenario: Notificación de finalización exitosa emitida desde el microservicio
- **WHEN** el servicio de persistencia de IA (`TemplatePersistenceService`) inserta satisfactoriamente un archivo generado en `tabla_archivo`
- **THEN** registra automáticamente una fila en `tabla_notificacion` con `tipo_evento = 'IA_GENERACION_COMPLETA'`, asignando `ref_usuario = ref_gestor`, `ref_evaluacion`, `ref_curso`, el enlace al editor de plantillas y metadatos del archivo creado, activando los mecanismos en tiempo real de Supabase sin requerir emisión desde el cliente.

#### Scenario: Notificación de error emitida desde el microservicio
- **WHEN** se produce una excepción fatal o falla irrecuperable durante la ejecución en segundo plano de un trabajo de generación que cuenta con `ref_gestor`
- **THEN** el microservicio de IA registra una fila en `tabla_notificacion` con `tipo_evento = 'IA_GENERACION_ERROR'` detallando la causa del error, asegurando que el docente reciba la alerta aunque haya cerrado su sesión durante el procesamiento.
