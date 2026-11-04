# Spec Delta: ai-rag-service

## ADDED Requirements

### Requirement: Interrupción y Cancelación Inmediata de Trabajos en Segundo Plano
El microservicio DEBE (SHALL) exponer un endpoint `POST /api/v1/generate/cancel/{job_id}` capaz de abortar la ejecución de cualquier tarea de generación activa asociada al identificador provisto, cancelando la corrutina concurrente (`asyncio.Task`), interrumpiendo peticiones HTTP a proveedores de inferencia y liberando los recursos en memoria.

#### Scenario: Cancelación de trabajo en ejecución activa
- **WHEN** se recibe una petición `POST /api/v1/generate/cancel/{job_id}` para un trabajo cuyo estado actual es `GENERANDO`
- **THEN** el sistema cancela la `asyncio.Task` en ejecución, emite el evento SSE `canceled` hacia las colas de suscriptores, actualiza el estado interno a `CANCELADO` y responde con `HTTP 200 OK`.

#### Scenario: Cancelación de trabajo inexistente o ya finalizado
- **WHEN** se recibe una petición de cancelación para un `job_id` que no existe o cuyo estado ya es `COMPLETADO`, `ERROR` o `CANCELADO`
- **THEN** el sistema responde con `HTTP 404 Not Found` si el trabajo no existe, o con `HTTP 200 OK` indicando que el trabajo ya no se encontraba en ejecución.

#### Scenario: Aislamiento de almacenamiento ante cancelación
- **WHEN** una tarea de generación es cancelada durante cualquiera de sus etapas intermedias (RAG, inferencia o ensamblado)
- **THEN** el sistema captura `asyncio.CancelledError`, registra el estado de cancelación en la traza y asegura que no se persista ningún registro parcial en `tabla_archivo` ni en el bucket de almacenamiento.
