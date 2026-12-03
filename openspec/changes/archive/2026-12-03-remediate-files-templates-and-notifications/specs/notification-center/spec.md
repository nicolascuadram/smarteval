## MODIFIED Requirements

### Requirement: Resolución Dinámica y Deduplicación de Destinatarios
El subsistema de despacho de notificaciones DEBE (SHALL) consolidar la lista de destinatarios únicos combinando únicamente fuentes existentes en esquema (`tabla_suscripcion`, `tabla_acceso` y `tabla_control_acceso`), sin consultar tablas inexistentes (`tabla_curso_estudiante`), garantizando que cada usuario reciba una sola notificación y omitiendo estrictamente al emisor.

#### Scenario: Notificación de publicación de material a estudiantes inscritos
- **WHEN** un docente publica un material o pauta en una evaluación asociada a un curso con estudiantes suscritos (`tabla_suscripcion`) y estudiantes en lista blanca (`tabla_control_acceso`)
- **THEN** el despachador resuelve el conjunto único de identificadores de usuario consultando `tabla_suscripcion`, `tabla_acceso` y `tabla_control_acceso` (sin consultar `tabla_curso_estudiante`), excluye al docente emisor e inserta un único registro en `tabla_notificacion` para cada estudiante destinatario.

#### Scenario: Omisión de emisor en despacho masivo
- **WHEN** el docente `ref_emisor` está registrado en la lista de gestores o suscritos del curso,
- **THEN** el despachador elimina su ID de los destinatarios antes de realizar la inserción masiva y el envío push.

## ADDED Requirements

### Requirement: Diagnóstico Web Push con Resolución de Ruta por Rol
El endpoint `POST /api/push/diagnostico` DEBE (SHALL) resolver una `url_destino` válida según el rol del usuario destinatario cuando el cliente no especifique una ruta explícita, evitando enlaces rotos hacia `/notificaciones`.

#### Scenario: Envío de notificación de diagnóstico sin url_destino explícita
- **WHEN** un usuario autenticado invoca `POST /api/push/diagnostico` sin proveer `url_destino`
- **THEN** el endpoint asigna `/docente/notificaciones` si el destinatario tiene rol `DOCENTE` o `ADMIN`, o `/estudiante/notificaciones` si tiene rol `ESTUDIANTE`.

### Requirement: Tipado Estricto de Eventos de Notificación Activos
El tipo `NotificationEventType` en `frontend/src/core/types/database.types.ts` DEBE (SHALL) declarar únicamente los 7 eventos de notificación soportados por el despachador (`MATERIAL_PUBLICADO`, `PAUTA_PUBLICADA`, `EVALUACION_INICIADA`, `AVISO_DOCENTE`, `IA_GENERACION_COMPLETA`, `IA_GENERACION_ERROR`, `GESTOR_ASIGNADO`), eliminando eventos y tipos muertos (`EvaluationPedagogicalHealth`).

#### Scenario: Compilación TypeScript sin eventos ni interfaces muertas
- **WHEN** se ejecuta la verificación de tipos y build del frontend
- **THEN** `NotificationEventType` contiene exactamente los 7 eventos activos y no existe la interfaz `EvaluationPedagogicalHealth` ni los 4 eventos obsoletos en `database.types.ts`.
