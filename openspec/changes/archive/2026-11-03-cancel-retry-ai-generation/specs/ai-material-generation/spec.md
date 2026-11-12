# Spec Delta: ai-material-generation

## ADDED Requirements

### Requirement: Cancelación Interactiva de Generación desde el Widget
El sistema DEBE (SHALL) permitir al usuario cancelar un proceso de generación en vuelo directamente desde `AiGenerationWidget`. Al accionar la cancelación, el frontend DEBE invocar el endpoint de aborto en el BFF/servicio de IA, interrumpir las suscripciones activas y actualizar el estado visual de la tarjeta.

#### Scenario: Docente cancela generación activa exitosamente
- **WHEN** un docente hace clic en el botón "Cancelar" de un trabajo en estado `GENERANDO` en `AiGenerationWidget`
- **THEN** el sistema envía una solicitud `POST /api/generate/cancel` con el `job_id`, detiene la escucha de eventos SSE, marca el trabajo como `CANCELADO` o lo remueve del listado y emite una confirmación al usuario.

#### Scenario: Fallo de red al solicitar cancelación
- **WHEN** el docente solicita la cancelación pero la petición al BFF falla por pérdida de conexión
- **THEN** el sistema descarta localmente la suscripción del trabajo, actualiza la interfaz indicando la detención y detiene el temporizador de sondeo activo.

---

### Requirement: Reintento de Generaciones Fallidas con Parámetros Idénticos
El sistema DEBE (SHALL) permitir relanzar un trabajo de generación que haya terminado en error, reutilizando exactamente la misma configuración, prompt libre e identificadores de archivos de contexto previamente especificados.

#### Scenario: Visibilidad condicional del botón volver a intentar
- **WHEN** una tarjeta de trabajo en `AiGenerationWidget` se encuentra en estado `ERROR`
- **THEN** el sistema muestra el botón "Volver a intentar" junto con el mensaje explicativo del fallo.

#### Scenario: Docente acciona el reintento de una evaluación fallida
- **WHEN** el docente hace clic en "Volver a intentar" sobre un trabajo fallido
- **THEN** el sistema recupera la configuración almacenada (`retryPayload`), inicia un nuevo ciclo de generación conservando el prompt y archivos originales, actualiza la tarjeta a estado `GENERANDO` con su contador reiniciado y suscribe los eventos en tiempo real.
