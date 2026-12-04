---
module: ai-material-generation
subsystem: ai-assistant
version: 1.1.0
status: stable
owner_agent_role: feature-developer
criticality: high
dependencies:
  - backend/dev/schema.sql#tabla_archivo
  - backend/dev/schema.sql#tabla_evaluacion
  - backend/dev/schema.sql#tabla_notificacion
  - openspec/specs/template-builder/spec.md
  - openspec/specs/file-management/spec.md
  - openspec/specs/evaluation-lifecycle/spec.md
---

# Capacidad: Generación de Material con IA y Gestión de Contexto (ai-material-generation)

## Purpose
Orquestar desde el frontend y la capa BFF la generación asistida por inteligencia artificial de evaluaciones (`PRUEBA`, `LABORATORIO`, `TAREA`, `PROYECTO`) e instrumentos complementarios (`RUBRICA`, `PAUTA_COTEJO`, `SOLUCIONARIO`), administrando la selección de materiales de apoyo indexables como contexto RAG, la transmisión en tiempo real de eventos de progreso (SSE) con sondeo paralelo y la persistencia del resultado en el editor de plantillas.

---

## 1. Bounded Context y Límites de Responsabilidad

### Responsabilidades Primarias
- Proveer modales docentes ([`GenerarDocumentoModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/ia/modals/GenerarDocumentoModal.tsx) y [`GenerarInstrumentoModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/ia/modals/GenerarInstrumentoModal.tsx)) para seleccionar el tipo de recurso, archivos de contexto indexables filtrados con `isIndexableFileType` e instrucciones pedagógicas en prompt libre, asignando títulos automáticamente mediante [`templateNaming.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/utils/templateNaming.ts).
- Administrar el contexto de estudio mediante [`ContextService`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/ai/ContextService.ts) y [`SelectorContextoApoyo.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/ia/modals/SelectorContextoApoyo.tsx): vincular/desvincular archivos (`es_contexto_ia`), ejecutar pre-indexación secuencial en cliente (paso 1/6, sondeo cada 1.5s hasta 60s) y monitorear chunks vectorizados.
- Implementar un patrón asíncrono no bloqueante: las peticiones al BFF retornan inmediatamente `HTTP 202 Accepted` con un `job_id` y `status: "INICIADO"`.
- Mantener la transmisión de eventos SSE: en producción ingresa directo a `ai-service` vía [`proxy/Caddyfile`](file:///c:/Users/nikoc/Desktop/Github/smarteval/proxy/Caddyfile) (`flush_interval -1`), usando `/api/generate/events/[job_id]` como proxy fallback en desarrollo.
- Ejecutar sondeo paralelo cada 2 segundos en `/api/generate/status` junto a la conexión SSE desde [`aiGenerationStore.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/stores/aiGenerationStore.ts), garantizando resiliencia ante cortes de proxy o túneles.
- Persistir trabajos activos en `localStorage` (`smarteval_ai_generations_v1`) con TTL de 24 horas (`TTL_24_HOURS_MS`), asociados al `userId` docente, incluyendo cancelación remota y reintento (`retryPayload`).
- Enlazar el artefacto persistido hacia la ruta completa del editor: `/docente/curso/{curso_id}/evaluacion/{evaluacion_id}/plantilla?tipo={tipo}&archivoId={archivo_id}`.

### Fuera de Alcance (Non-Goals)
- No implementa la lógica interna del microservicio FastAPI en Python (chunking, embeddings, búsqueda híbrida en `tabla_vector`), responsabilidad de `ai-rag-service`.
- No gestiona la configuración de proveedores de IA, catálogos de modelos ni claves encriptadas (responsabilidad de `system-admin`).
- No compila documentos a binarios PDF vectoriales en el cliente (responsabilidad de `template-builder`).
- No administra los permisos de acceso de los alumnos ni la publicación definitiva del archivo (responsabilidad de `file-management` y `evaluation-lifecycle`).

---

## 2. Contratos de Datos e Interfaces

### Tipos de Dominio y DTOs (TypeScript)
```typescript
export type TipoEvaluacionGenerativa = 'PRUEBA' | 'LABORATORIO' | 'TAREA' | 'PROYECTO';
export type TipoInstrumentoGenerativo = 'RUBRICA' | 'PAUTA_COTEJO' | 'SOLUCIONARIO';
export type EstadoGeneracion = 'GENERANDO' | 'COMPLETADO' | 'ERROR' | 'CANCELADO';

export interface GenerateEvaluationDTO {
    ref_evaluacion: string;
    instrucciones: string;
    tipo_evaluacion?: TipoEvaluacionGenerativa;
    num_preguntas?: number;
    modalidad_preferida?: 'MIXTA' | 'DESARROLLO' | 'SELECCION_MULTIPLE' | 'SUB_INCISOS';
    modelo_override?: string;
    contexto_adicional?: Record<string, unknown>;
    job_id?: string;
    ref_gestor?: string;
    nombre_docente?: string;
    archivos_ids?: string[];
    titulo_documento?: string;
}

export interface GenerateInstrumentDTO {
    ref_evaluacion: string;
    tipo_instrumento: TipoInstrumentoGenerativo;
    prueba_json: Record<string, unknown>;
    ref_archivo_base?: string;
    instrucciones?: string;
    cantidad_columnas?: number;
    modelo_override?: string;
    contexto_adicional?: Record<string, unknown>;
    job_id?: string;
    ref_gestor?: string;
    nombre_docente?: string;
    titulo_documento?: string;
    archivos_ids?: string[];
}

export interface GenerateQueuedResponseDTO {
    success: boolean;
    job_id: string;
    status: string; // "INICIADO"
    message: string;
    ref_evaluacion?: string;
}

export interface AiGenerationJob {
    id: string; // job_id
    userId?: string;
    tipoRecurso: 'DOCUMENTO' | 'INSTRUMENTO';
    tipoEspecifico: string;
    tituloDocumento: string;
    courseId: string;
    evalId: string;
    estado: EstadoGeneracion;
    pasoActual: number;
    totalPasos: number;
    descripcionPaso: string;
    porcentaje?: number;
    segundos: number;
    startTime: number;
    archivoId?: string;
    urlEditor?: string;
    errorMensaje?: string;
    retryPayload?: Record<string, any>;
}
```

### Eventos Server-Sent Events (SSE)
- **`event: connected`:** Handshake inicial `{ job_id, status: 'CONECTADO' }`.
- **`event: step`:** Actualización de fase del pipeline `{ job_id, pasoActual, totalPasos, descripcion, porcentaje }`.
- **`event: pulse`:** Latido de actividad periódica `{ job_id, descripcion, porcentaje, tiempo_transcurrido }`.
- **`event: completed`:** Finalización exitosa `{ job_id, status: 'COMPLETADO', archivo_id, nombre_archivo, url_editor?, latencia_segundos?, tokens? }` (`ai-service` no emite `url_editor` en el stream SSE). Cuando no se provee `url_editor` o el cliente recupera vía polling, el frontend construye `/docente/curso/${courseId}/evaluacion/${evalId}/plantilla?tipo=${tipo}&archivoId=${archivo_id}`.
- **`event: error`:** Fallo fatal en el proceso `{ job_id, status: 'ERROR', error: string }`.
- **`event: canceled`:** Confirmación de cancelación remota `{ job_id, status: 'CANCELADO', message: string }`.

### Endpoints BFF (Astro SSR)
- `POST /api/generate/evaluation`: Encola la generación de un documento de evaluación y retorna `202 Accepted` con `status: "INICIADO"`.
- `POST /api/generate/instrument`: Encola la generación de rúbrica, pauta o solucionario y retorna `202 Accepted` con `status: "INICIADO"`.
- `POST /api/generate/cancel`: Solicita la cancelación remota del trabajo en `ai-service` (`POST /api/v1/generate/cancel/{job_id}`).
- `GET /api/generate/events/[job_id]`: Proxy SSE fallback en desarrollo con `Content-Type: text/event-stream` y `X-Accel-Buffering: no` (en producción `proxy/Caddyfile` enruta directo a `ai-service:8001` con `flush_interval -1`).
- `GET /api/generate/status?job_id=...`: Endpoint de sondeo REST ejecutado en paralelo cada 2s y ante cierres de SSE.
- `GET /api/models/available`: Retorna los modelos LLM habilitados para selección docente desde `tabla_configuracion_ia`.
- `POST /api/context/index`: Gatilla la indexación vectorial de un archivo existente (`202 Accepted`).
- `DELETE /api/context/[id]`: Desindexa el archivo y purga sus vectores asociados.
- `GET /api/context/[id]`: Retorna el estado de indexación y el conteo de fragmentos (`chunks_count`).

---

## 3. Invariantes Críticas del Sistema

> [!IMPORTANT]
> Reglas técnicas inviolables de la capa cliente y BFF de generación con IA:

- **INV-GEN-01 (Iniciación Asíncrona No Bloqueante):** Toda petición de generación debe responder en menos de 2 segundos con `HTTP 202 Accepted`, `status: "INICIADO"` y un `job_id` unívoco, sin retener conexiones HTTP en espera del LLM.
- **INV-GEN-02 (Persistencia Local y TTL de Trabajos):** Todo trabajo debe respaldarse en `localStorage` (`smarteval_ai_generations_v1`) con poda automática de registros mayores a 24 horas (`TTL_24_HOURS_MS`), rehidratándose al recargar o iniciar sesión.
- **INV-GEN-03 (Tolerancia a Fallos de Transporte SSE):** El cliente ejecuta sondeo paralelo cada 2s en `/api/generate/status` y consulta inmediatamente dicho endpoint si `EventSource` falla o se cierra, evitando marcar falsos errores.
- **INV-GEN-04 (Compatibilidad Estricta de Esquema con Template Builder):** El payload persistido en `tabla_archivo.datos_plantilla` debe cumplir `DocumentoPlantillaJSON` (versión 1) con `origen = 'IA'`, abriéndose directamente en `/docente/curso/{curso_id}/evaluacion/{evaluacion_id}/plantilla`.
- **INV-GEN-05 (Aislamiento de Disponibilidad de Archivos de Contexto):** Un archivo puede marcarse con `es_contexto_ia = true` e indexarse independientemente de que su `estado_visibilidad` sea `'OCULTO'`.
- **INV-GEN-06 (Mapeo Amigable de Errores de Infraestructura en BFF):** Si `ai-service` rechaza conexión (`ECONNREFUSED`), los endpoints de generación deben responder `HTTP 503` con mensaje explícito en español. *(Brecha pendiente documentada: `/api/context/index.ts` retorna `202`, `/api/context/[id].ts` retorna `200`/fallback y `/api/generate/status.ts` retorna `200 UNKNOWN`)*.

---

## 4. Diagramas de Flujo y Estados

### Máquina de Estados del Trabajo de Generación (`AiGenerationJob`)
```mermaid
stateDiagram-v2
    [*] --> GENERANDO: POST /api/generate/... (202 Accepted, status INICIADO)
    GENERANDO --> GENERANDO: Evento step / pulse / polling 2s
    GENERANDO --> COMPLETADO: Evento completed / status === 'COMPLETADO'\n[Se genera archivo_id y ruta plantilla]
    GENERANDO --> ERROR: Evento error / status === 'ERROR'
    GENERANDO --> CANCELADO: POST /api/generate/cancel / event canceled
    COMPLETADO --> [*]: Docente abre editor o descarta notificación
    ERROR --> GENERANDO: Reintento con retryPayload
    ERROR --> [*]: Docente descarta notificación de error
    CANCELADO --> [*]: Se detienen suscripciones y se remueve/descarta
```

### Flujo Asíncrono Completo: Cliente, BFF y Microservicio IA
```mermaid
sequenceDiagram
    autonumber
    actor Docente
    participant View as GenerarIaView / Widget
    participant Store as aiGenerationStore
    participant BFF as Astro BFF / Caddy
    participant AIService as FastAPI (ai-service)
    participant Editor as TemplateEditor

    Docente->>View: Selecciona archivos indexables y prompt libre
    opt Archivos de contexto sin indexar
        View->>BFF: POST /api/context/index + poll GET /api/context/[id] (1.5s, máx 60s)
    end
    View->>BFF: POST /api/generate/evaluation
    BFF->>AIService: POST /api/v1/generate/evaluation
    AIService-->>BFF: 202 Accepted { job_id, status: 'INICIADO' }
    BFF-->>View: 202 Accepted { job_id, status: 'INICIADO' }

    View->>Store: Registra trabajo en $activeAiGenerations (localStorage, TTL 24h)
    View->>BFF: Abre EventSource /api/generate/events/[job_id]
    BFF->>AIService: Stream SSE (Caddy flush_interval -1 en prod)

    par Transmisión SSE y Sondeo Paralelo (2s)
        AIService-->>View: Eventos step / pulse
    and
        Store->>BFF: GET /api/generate/status?job_id=... (cada 2s)
    end

    alt Finalización Exitosa
        AIService-->>View: event: completed { archivo_id, nombre_archivo }
        View->>Store: Marca estado = 'COMPLETADO'
        Docente->>View: Hace clic en "Abrir en Editor"
        View->>Editor: Redirige a /docente/curso/[id]/evaluacion/[evalId]/plantilla?tipo=...&archivoId=...
    else Cancelación por el Docente
        Docente->>View: Presiona "Cancelar"
        View->>BFF: POST /api/generate/cancel { job_id }
        BFF->>AIService: POST /api/v1/generate/cancel/{job_id}
        AIService-->>View: event: canceled
    end
```

---

## Requirements

### Requirement: Encolamiento Asíncrono de Evaluaciones
El sistema DEBE (SHALL) permitir a los docentes solicitar la generación de pruebas, laboratorios, tareas y proyectos respondiendo con acuse inmediato (`202 Accepted`) para evitar bloqueos en el navegador.

#### Scenario: Petición válida de generación de evaluación
- **WHEN** un docente envía los parámetros requeridos (`ref_evaluacion`, `instrucciones`, `tipo_evaluacion`) mediante `AiService.startEvaluation`
- **THEN** el sistema encola la solicitud en el microservicio de IA y retorna inmediatamente `HTTP 202` con `status: "INICIADO"` y el `job_id` asignado.

#### Scenario: Falta de identificador de evaluación
- **WHEN** se envía una petición omitiendo el parámetro obligatorio `ref_evaluacion`
- **THEN** el endpoint BFF retorna `HTTP 400 Bad Request` sin contactar al microservicio.

---

### Requirement: Encolamiento Asíncrono de Instrumentos Complementarios
El sistema DEBE (SHALL) permitir generar rúbricas, pautas de cotejo o solucionarios vinculados a una evaluación existente previamente generada o estructurada en JSON.

#### Scenario: Generación de rúbrica a partir de examen existente
- **WHEN** el docente envía `ref_evaluacion`, `tipo_instrumento = 'RUBRICA'`, el contenido `prueba_json` y opcionalmente `cantidad_columnas` (entre 3 y 7)
- **THEN** el sistema encola el trabajo de elaboración de matriz de rúbrica asociada con la dimensionalidad requerida y devuelve el `job_id` correspondiente.

#### Scenario: Generación de solucionario a partir de examen existente
- **WHEN** el docente envía `ref_evaluacion`, `tipo_instrumento = 'SOLUCIONARIO'`, `prueba_json` o `ref_archivo_base`, y opcionalmente `archivos_ids`
- **THEN** el sistema encola el trabajo de generación del solucionario y retorna `HTTP 202` con `status: "INICIADO"` y el `job_id` asignado.

---

### Requirement: Transmisión y Procesamiento de Eventos de Progreso vía SSE
El sistema DEBE (SHALL) transmitir el flujo continuo de Server-Sent Events desde el microservicio hacia el cliente, reflejando el avance porcentual y descriptivo en la interfaz.

#### Scenario: Recepción de eventos de etapa
- **WHEN** el microservicio emite un evento `step` o `pulse` durante el análisis de documentos o síntesis
- **THEN** el cliente actualiza el progreso en el widget visual mostrando el porcentaje y la descripción de la fase actual.

#### Scenario: Recepción de evento de finalización
- **WHEN** se recibe el evento `completed`
- **THEN** el cliente actualiza el estado a `COMPLETADO`, cierra la conexión EventSource y habilita el enlace hacia `/docente/curso/{curso_id}/evaluacion/{eval_id}/plantilla?tipo={tipo}&archivoId={archivo_id}`.

---

### Requirement: Sincronización Paralela y Recuperación de Estado vía Polling
El sistema DEBE (SHALL) ejecutar sondeo REST periódico en paralelo a SSE y ante caídas de conexión para asegurar que ningún trabajo pierda su estado final.

#### Scenario: Sondeo paralelo y caída del canal SSE
- **WHEN** un trabajo permanece en estado `GENERANDO` o la conexión EventSource falla antes de recibir `completed`
- **THEN** `aiGenerationStore` consulta `/api/generate/status?job_id=...` cada 2 segundos hasta recuperar el `archivo_id` o estado terminal sin perder el progreso.

---

### Requirement: Persistencia Reactiva de Trabajos Activos en el Navegador
El sistema DEBE (SHALL) preservar los trabajos en `localStorage` asociados al `userId` docente con TTL de 24 horas, aislando memoria al cerrar sesión y rehidratando al autenticar.

#### Scenario: Recarga de página con generación en curso
- **WHEN** el usuario docente recarga la pestaña mientras se ejecuta un trabajo de IA
- **THEN** la tienda reactiva hidrata los trabajos vigentes (<24h) del docente desde `localStorage`, restaura el widget con los segundos acumulados y reanuda la escucha SSE y el sondeo.

#### Scenario: Cierre de sesión y preservación no destructiva
- **WHEN** el docente cierra sesión voluntariamente o la sesión expira
- **THEN** el sistema detiene los temporizadores en segundo plano y limpia la memoria reactiva (`resetActiveGenerationsMemory`), conservando los registros asociados al `userId` en `localStorage`.

#### Scenario: Inicio de sesión de docente y rehidratación sincronizada
- **WHEN** un usuario autenticado con rol `DOCENTE` inicia sesión o recarga su perfil
- **THEN** `hydrateUserAiGenerations(userId)` recupera sus trabajos vigentes, consulta `/api/generate/status` para los pendientes, actualiza a `COMPLETADO`, `ERROR` o `CANCELADO` y despliega el widget.

---

### Requirement: Pre-indexación Secuencial y Gestión de Contexto RAG
El sistema DEBE (SHALL) permitir vincular archivos como contexto RAG y pre-indexar automáticamente los documentos seleccionados pendientes antes de iniciar la generación.

#### Scenario: Pre-indexación secuencial previa a la generación
- **WHEN** el docente inicia una generación seleccionando archivos con `estado_indexacion` distinto de `'SUCCESS'`
- **THEN** el cliente ejecuta el paso 1/6 disparando `POST /api/context/index` y sondeando `GET /api/context/[id]` cada 1.5s (hasta 60s) antes de enviar la generación.

#### Scenario: Desindexación y purga de vectores
- **WHEN** el docente desvincula un archivo del contexto de IA mediante `ContextService.unindexFile`
- **THEN** el sistema purga los vectores almacenados en `tabla_vector` y restablece el estado de indexación a `NOT_INDEXED`.

---

### Requirement: Manejo Resiliente de Desconexiones con el Microservicio de IA
El sistema DEBE (SHALL) interceptar fallos de comunicación `ECONNREFUSED` en los endpoints BFF de generación entregando diagnósticos claros `HTTP 503` al usuario.

#### Scenario: Microservicio de IA detenido o no disponible
- **WHEN** el BFF intenta conectar con `ai-service` en `/api/generate/evaluation`, `/api/generate/instrument` o `/api/generate/cancel` y recibe `ECONNREFUSED`
- **THEN** el sistema responde con `HTTP 503` informando en español que el microservicio de IA no está disponible.

---

### Requirement: Compatibilidad de Esquemas de Plantillas con Campo Matrícula
El generador de scaffold y validador Pydantic del microservicio DEBE (SHALL) reconocer `mostrar_matricula` en `DatosEstudiantePayload` asegurando coherencia bidireccional con el editor del frontend.

#### Scenario: Generación determinista de scaffold con campo matrícula
- **WHEN** el servicio de generación crea los bloques deterministas institucionales para una evaluación o instrumento
- **THEN** el bloque `DATOS_ESTUDIANTE` se instancia conforme al modelo Pydantic incluyendo `mostrar_matricula` con valor por defecto booleano.

---

### Requirement: Parametrización y Validación en Modales de Generación Asistida
El sistema DEBE (SHALL) filtrar estrictamente archivos `APOYO` indexables mediante `isIndexableFileType`, usar instrucciones conceptuales en prompt libre y generar títulos automáticamente.

#### Scenario: Generación de Instrumento restringida a documentos oficiales y apoyo indexable
- **WHEN** el docente abre `GenerarInstrumentoModal`
- **THEN** el selector base filtra archivos `DOCUMENTO` y, solo para `'SOLUCIONARIO'`, habilita un selector de contexto `APOYO` filtrado estrictamente con `isIndexableFileType`.

#### Scenario: Selector de contexto de apoyo en documentos de evaluación
- **WHEN** el docente abre `GenerarDocumentoModal`
- **THEN** `SelectorContextoApoyo` filtra estrictamente archivos `tipo_documento = 'APOYO'` validados con `isIndexableFileType`, excluyendo audio, video local/web o binarios no indexables.

#### Scenario: Prompt libre conceptual sin controles numéricos ni dificultad
- **WHEN** el docente interactúa con el modal de generación de evaluación
- **THEN** el sistema expone tipo de evaluación, selector de contexto y prompt libre conceptual, generando el título automáticamente con `templateNaming.ts` sin selectores de dificultad ni cantidad fija.

---

### Requirement: Cancelación Interactiva de Generación desde el Widget
El sistema DEBE (SHALL) permitir cancelar un trabajo en ejecución desde `AiGenerationWidget` invocando `POST /api/generate/cancel`, deteniendo suscripciones y actualizando el estado a `CANCELADO`.

#### Scenario: Docente cancela generación activa exitosamente
- **WHEN** un docente hace clic en "Cancelar" sobre un trabajo en estado `GENERANDO` en `AiGenerationWidget`
- **THEN** el sistema envía `POST /api/generate/cancel` con `job_id`, detiene la escucha SSE y el sondeo, marca el trabajo como `CANCELADO` y libera el seguimiento activo.

#### Scenario: Fallo de red al solicitar cancelación
- **WHEN** el docente solicita cancelar pero la petición al BFF falla por pérdida de conexión
- **THEN** el sistema descarta localmente la suscripción del trabajo, detiene el temporizador de sondeo y actualiza la interfaz indicando la detención.

---

### Requirement: Reintento de Generaciones Fallidas con Parámetros Idénticos
El sistema DEBE (SHALL) permitir relanzar un trabajo terminado en `ERROR` reutilizando exactamente su `retryPayload` almacenado.

#### Scenario: Docente acciona el reintento de una evaluación fallida
- **WHEN** el docente hace clic en "Volver a intentar" en una tarjeta en estado `ERROR`
- **THEN** el sistema recupera `retryPayload`, reinicia el trabajo a estado `GENERANDO` con el cronómetro en cero y reabre la escucha SSE y el sondeo.

---

### Requirement: Generación de Solucionarios y Restricción de Alcance Pedagógico
El sistema DEBE (SHALL) generar solucionarios resolviendo preguntas acotadas del documento base, limitando proyectos complejos a su estructura modular y anclándose opcionalmente a material RAG.

#### Scenario: Resolución de preguntas delimitadas y proyectos complejos
- **WHEN** el documento base contiene preguntas de desarrollo, selección múltiple o código acotado (o bien un proyecto extenso)
- **THEN** el solucionario entrega respuestas paso a paso con puntajes, o bien delimita proyectos extensos a una estructura modular base con nota pedagógica.

#### Scenario: Anclaje opcional al material de apoyo RAG
- **WHEN** el docente selecciona archivos `APOYO` en el solucionario (o los omite)
- **THEN** el sistema recupera fragmentos RAG si hay archivos seleccionados, o resuelve autónomamente desde el documento base si no se seleccionó contexto.

---

### Requirement: Generación de Rúbricas Analíticas con Dimensionalidad Adaptativa (3 a 7 Niveles)
El sistema DEBE (SHALL) adaptar prompt y validación para generar matrices de rúbrica de 3 a 7 columnas con claves dinámicas por nivel y suma de ponderaciones normalizada al 100%.

#### Scenario: Generación de rúbrica con N columnas y pesos normalizados
- **WHEN** se solicita una rúbrica con `cantidad_columnas = N` (`3 <= N <= 7`) o selección autónoma (5 por defecto)
- **THEN** la matriz contiene exactamente `N` niveles, cada criterio mapea descriptores únicamente a las claves reales de esos `N` niveles y los pesos suman exactamente 100%.

#### Scenario: Rechazo de estructuras con cardinalidad fuera de rango
- **WHEN** la salida del LLM produce menos de 3 o más de 7 niveles de desempeño
- **THEN** la validación Pydantic rechaza la estructura e instruye autocorrección o fallback a la escala estándar de 5 niveles.

---

### Requirement: Restricción Contextual y Aislamiento de Visibilidad de AiGenerationWidget
El componente `AiGenerationWidget` DEBE (SHALL) renderizarse exclusivamente en rutas `/docente/*` para usuarios autenticados con rol `DOCENTE`, mostrando solo sus propios trabajos.

#### Scenario: Navegación fuera de vistas docentes o rol no autorizado
- **WHEN** la ruta no inicia con `/docente` o el usuario no tiene rol `DOCENTE`
- **THEN** el widget no se renderiza en el DOM sin interrumpir tareas activas del docente propietario.

#### Scenario: Filtrado por pertenencia de usuario
- **WHEN** un docente consulta sus vistas `/docente/*`
- **THEN** el widget muestra únicamente los trabajos cuyo `userId` coincide con su identificador (más trabajos legacy sin `userId`).

---

### Requirement: Emisión Autónoma y Desacoplada de Notificaciones de Generación
El microservicio `ai-service` DEBE (SHALL) insertar notificaciones directamente en `tabla_notificacion` al persistir el documento o fallar, independientemente de la sesión activa del docente.

#### Scenario: Notificación de finalización exitosa emitida desde el microservicio
- **WHEN** `TemplatePersistenceService` inserta un archivo generado en `tabla_archivo`
- **THEN** registra una fila en `tabla_notificacion` con `tipo_evento = 'IA_GENERACION_COMPLETA'`, `ref_usuario = ref_gestor`, `ref_evaluacion`, `ref_curso` y `url_destino` completa (`/docente/curso/{curso_id}/evaluacion/{evaluacion_id}/plantilla?tipo=...&archivoId=...`).

#### Scenario: Notificación de error emitida desde el microservicio
- **WHEN** ocurre una excepción irrecuperable durante un trabajo que cuenta con `ref_gestor`
- **THEN** `ai-service` registra una fila en `tabla_notificacion` con `tipo_evento = 'IA_GENERACION_ERROR'` detallando la causa del fallo.

---

## 6. Hallazgos de Auditoría y Deuda Técnica (Audit Log)

- [ ] **DEBT-GEN-01 (Estimación de Tokens de Contexto en Modal):** Actualmente el modal de selección de archivos permite adjuntar múltiples documentos sin alertar si el volumen consolidado excederá el límite de tokens del modelo. Se recomienda calcular y mostrar un indicador de tamaño de contexto antes del envío.
- [ ] **DEBT-GEN-03 (Sincronización de Cronómetro entre Pestañas):** El store guarda en `localStorage`, pero no implementa un escuchador del evento nativo `window.addEventListener('storage')`. Si se tienen dos pestañas abiertas, el cronómetro de segundos puede presentar un leve desfasaje visual entre ellas.

---

## 7. Mapeo de Código Fuente (Code Map)

- **Servicios Frontend de IA:**
  - [`frontend/src/services/ai/AiService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/ai/AiService.ts): Métodos de inicio asíncrono, cancelación, suscripción EventSource SSE y DTOs.
  - [`frontend/src/services/ai/AiGenerationManager.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/ai/AiGenerationManager.ts): Gestor de ciclo de vida, pre-indexación secuencial y reintentos.
  - [`frontend/src/services/ai/ContextService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/ai/ContextService.ts): Enlace con endpoints de indexación y desindexación de contexto.
- **Gestión de Estado y Utilidades:**
  - [`frontend/src/core/stores/aiGenerationStore.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/stores/aiGenerationStore.ts): Átomo `$activeAiGenerations`, persistencia `localStorage` con TTL 24h y sondeo paralelo cada 2s.
  - [`frontend/src/core/stores/authStore.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/stores/authStore.ts): Dispara `hydrateUserAiGenerations` y `resetActiveGenerationsMemory` según sesión.
  - [`frontend/src/core/utils/fileClassification.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/utils/fileClassification.ts): Función `isIndexableFileType` y clasificación de formatos admitidos.
  - [`frontend/src/core/utils/templateNaming.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/utils/templateNaming.ts): Generación automática de títulos (`generarNombrePorDefecto`).
- **Componentes de Interfaz de Generación:**
  - [`frontend/src/components/ia/GenerarIaView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/ia/GenerarIaView.tsx): Vista integral de generación asistida dentro de la evaluación.
  - [`frontend/src/components/ia/AiGenerationWidget.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/ia/AiGenerationWidget.tsx): Widget flotante global con progreso, cancelación, reintento y enlace al editor.
  - [`frontend/src/components/ia/modals/GenerarDocumentoModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/ia/modals/GenerarDocumentoModal.tsx): Modal de generación de evaluaciones con prompt libre.
  - [`frontend/src/components/ia/modals/GenerarInstrumentoModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/ia/modals/GenerarInstrumentoModal.tsx): Modal de generación de rúbricas, pautas y solucionarios.
  - [`frontend/src/components/ia/modals/SelectorContextoApoyo.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/ia/modals/SelectorContextoApoyo.tsx): Selector estandarizado de archivos `APOYO` indexables.
- **Rutas BFF (Astro SSR) y Proxy:**
  - [`frontend/src/pages/api/generate/evaluation.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/api/generate/evaluation.ts): Proxy POST no bloqueante a FastAPI.
  - [`frontend/src/pages/api/generate/instrument.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/api/generate/instrument.ts): Proxy POST para instrumentos complementarios.
  - [`frontend/src/pages/api/generate/cancel.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/api/generate/cancel.ts): Proxy POST de cancelación remota.
  - [`frontend/src/pages/api/generate/events/[job_id].ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/api/generate/events/[job_id].ts): Proxy streaming SSE de respaldo en desarrollo.
  - [`frontend/src/pages/api/generate/status.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/api/generate/status.ts): Endpoint de consulta REST de estado.
  - [`frontend/src/pages/api/models/available.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/api/models/available.ts): Listado de modelos LLM disponibles para docentes.
  - [`frontend/src/pages/api/context/index.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/api/context/index.ts) y [`[id].ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/api/context/[id].ts): Endpoints de gestión de archivos de contexto.
  - [`frontend/src/core/utils/ai-service.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/utils/ai-service.ts): Cliente y utilidades BFF hacia `ai-service`.
  - [`proxy/Caddyfile`](file:///c:/Users/nikoc/Desktop/Github/smarteval/proxy/Caddyfile): Enrutamiento directo SSE (`/api/generate/events/*` → `ai-service:8001`) con `flush_interval -1`.
- **Base de Datos:**
  - [`backend/dev/schema.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/schema.sql): Columnas `es_contexto_ia` y `estado_indexacion` en `tabla_archivo`, y tabla `tabla_notificacion`.
