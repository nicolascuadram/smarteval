---
module: ai-material-generation
subsystem: ai-assistant
version: 1.0.0
status: stable
owner_agent_role: feature-developer
criticality: high
dependencies:
  - backend/dev/schema.sql#tabla_archivo
  - backend/dev/schema.sql#tabla_evaluacion
  - openspec/specs/template-builder/spec.md
  - openspec/specs/file-management/spec.md
  - openspec/specs/evaluation-lifecycle/spec.md
---

# Capacidad: Generación de Material con IA y Gestión de Contexto (ai-material-generation)

## Purpose
Orquestar desde el frontend y la capa BFF la generación asistida por inteligencia artificial de evaluaciones (pruebas, controles, laboratorios) e instrumentos complementarios (rúbricas analíticas y pautas de cotejo), administrando la selección de materiales de referencia como contexto RAG, gestionando la transmisión en tiempo real de eventos de progreso (SSE) y persistiendo el resultado estructurado en el editor de plantillas.

---

## 1. Bounded Context y Límites de Responsabilidad

### Responsabilidades Primarias
- Proveer interfaces docentes para parametrizar la generación asistida: selección de modalidad de preguntas (`DESARROLLO`, `SELECCION_MULTIPLE`, `SUB_INCISOS`, `MIXTA`), cantidad de ítems, nivel de dificultad, instrucciones pedagógicas y título del documento.
- Administrar el contexto de estudio para la generación mediante [`ContextService`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/ai/ContextService.ts): vincular/desvincular archivos de la asignatura (`es_contexto_ia`), gatillar su indexación y monitorear la cantidad de chunks vectorizados.
- Desacoplar la experiencia del usuario implementando un patrón de trabajo en segundo plano no bloqueante: la petición al BFF retorna inmediatamente `HTTP 202 Accepted` con un identificador de trabajo (`job_id`).
- Mantener la suscripción y transmisión de eventos en tiempo real mediante Server-Sent Events (SSE) a través de la ruta proxy `/api/generate/events/[job_id]`.
- Proveer un mecanismo de respaldo automático mediante sondeo periódico (*polling fallback*) en `/api/generate/status` para recuperar el estado final si la conexión SSE se interrumpe por proxies intermedios o túneles de desarrollo.
- Persistir los trabajos activos en el almacenamiento local del cliente (`localStorage`) a través del almacén reactivo [`aiGenerationStore.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/stores/aiGenerationStore.ts), permitiendo que el widget flotante mantenga el seguimiento aunque el docente navegue entre páginas o recargue la ventana.
- Dar formato al material generado cumpliendo rigurosamente el esquema de [`template.types.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/types/template.types.ts) (`DocumentoPlantillaJSON`) y enlazarlo directamente con el editor de plantillas mediante la URL de destino (`url_editor`).

### Fuera de Alcance (Non-Goals)
- No implementa la lógica interna del microservicio FastAPI en Python (chunking, generación de embeddings matemáticos, consultas vectoriales en `tabla_vector`), lo cual es responsabilidad exclusiva de `ai-rag-service`.
- No gestiona la configuración de proveedores de IA, catálogos de modelos ni claves secretas de API encriptadas (responsabilidad de `system-admin`).
- No compila documentos a binarios PDF vectoriales en el cliente (responsabilidad de `template-builder`).
- No administra los permisos de acceso de los alumnos ni la publicación definitiva del archivo (responsabilidad de `file-management` y `evaluation-lifecycle`).

---

## 2. Contratos de Datos e Interfaces

### Tipos de Dominio y DTOs (TypeScript)
```typescript
export type TipoEvaluacionGenerativa = 'PRUEBA' | 'LABORATORIO' | 'TAREA' | 'PROYECTO';
export type TipoInstrumentoGenerativo = 'RUBRICA' | 'PAUTA_COTEJO';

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
    modelo_override?: string;
    contexto_adicional?: Record<string, unknown>;
    job_id?: string;
    ref_gestor?: string;
    nombre_docente?: string;
    titulo_documento?: string;
}

export interface GenerateQueuedResponseDTO {
    success: boolean;
    job_id: string;
    status: string;
    message: string;
    ref_evaluacion?: string;
}

export interface AiGenerationJob {
    id: string; // job_id
    tipoRecurso: 'DOCUMENTO' | 'INSTRUMENTO';
    tipoEspecifico: string;
    tituloDocumento: string;
    courseId: string;
    evalId: string;
    estado: 'GENERANDO' | 'COMPLETADO' | 'ERROR';
    pasoActual: number;
    totalPasos: number;
    descripcionPaso: string;
    porcentaje?: number;
    segundos: number;
    startTime: number;
    archivoId?: string;
    urlEditor?: string;
    errorMensaje?: string;
}
```

### Eventos Server-Sent Events (SSE)
- **`event: connected`:** Handshake inicial de confirmación de canal `{ job_id, status: 'CONECTADO' }`.
- **`event: step`:** Actualización de fase del pipeline `{ job_id, pasoActual, totalPasos, descripcion, porcentaje }`.
- **`event: pulse`:** Latido de actividad periódica `{ job_id, descripcion, porcentaje, tiempo_transcurrido }`.
- **`event: completed`:** Finalización exitosa `{ job_id, status: 'COMPLETADO', archivo_id, nombre_archivo, url_editor, latencia_segundos, tokens }`.
- **`event: error`:** Fallo fatal en el proceso `{ job_id, status: 'ERROR', error: string }`.

### Endpoints BFF (Astro SSR)
- `POST /api/generate/evaluation`: Encola la generación de un documento de prueba en el microservicio y retorna 202.
- `POST /api/generate/instrument`: Encola la generación de rúbrica o pauta vinculada a una prueba existente y retorna 202.
- `GET /api/generate/events/[job_id]`: Proxy SSE con cabeceras `Content-Type: text/event-stream` y `X-Accel-Buffering: no`.
- `GET /api/generate/status?job_id=...`: Endpoint de sondeo REST de recuperación de estado.
- `POST /api/context/index`: Gatilla la indexación vectorial de un archivo existente.
- `DELETE /api/context/[id]`: Desindexa el archivo y purga sus vectores asociados.
- `GET /api/context/[id]`: Retorna el estado de indexación y el conteo de fragmentos (`chunks_count`).

---

## 3. Invariantes Críticas del Sistema

> [!IMPORTANT]
> Reglas técnicas inviolables de la capa cliente y BFF de generación con IA:

- **INV-GEN-01 (Iniciación Asíncrona No Bloqueante):** Toda petición de generación debe responder en menos de 2 segundos con `HTTP 202 Accepted` y un `job_id` unívoco. Jamás debe retenerse una conexión HTTP tradicional en espera de la respuesta del modelo de lenguaje.
- **INV-GEN-02 (Persistencia Local de Trabajos en Curso):** Todo trabajo en estado `GENERANDO` debe respaldarse inmediatamente en `localStorage` (`smarteval_ai_generations_v1`). Al navegar o recargar, el almacén reactivo debe rehidratarse calculando el tiempo transcurrido (`segundos = (now - startTime) / 1000`) y reconectándose al flujo de eventos o al sondeo.
- **INV-GEN-03 (Tolerancia a Fallos de Transporte SSE):** Si el navegador detecta `EventSource.CLOSED` o un fallo de red en la transmisión SSE, el cliente debe consultar de inmediato el endpoint REST `/api/generate/status` antes de declarar un error al docente, asegurando que trabajos completados en el servidor no se marquen como fallidos por interrupciones de socket.
- **INV-GEN-04 (Compatibilidad Estricta de Esquema con Template Builder):** El payload generado y persistido en `tabla_archivo.datos_plantilla` debe cumplir el 100% de la especificación `DocumentoPlantillaJSON` (versión 1) y registrarse con `origen = 'IA'`, garantizando que el editor visual pueda abrir el documento de inmediato sin necesidad de transformaciones intermedias.
- **INV-GEN-05 (Aislamiento de Disponibilidad de Archivos de Contexto):** Un archivo del curso puede marcarse como `es_contexto_ia = true` e indexarse para la IA independientemente de que se encuentre en `estado_visibilidad = 'OCULTO'` para los estudiantes. El contexto pedagógico del docente no exige visibilidad pública previa.
- **INV-GEN-06 (Mapeo Amigable de Errores de Infraestructura en BFF):** Si el contenedor de Docker de `ai-service` está inactivo o rechaza la conexión (`ECONNREFUSED`), el BFF debe responder con `HTTP 503` y un mensaje explícito en español orientando sobre el estado del contenedor, en lugar de propagar códigos crudos de NodeJS.

---

## 4. Diagramas de Flujo y Estados

### Máquina de Estados del Trabajo de Generación (`AiGenerationJob`)
```mermaid
stateDiagram-v2
    [*] --> GENERANDO: POST /api/generate/... (202 Accepted)
    GENERANDO --> GENERANDO: Evento step / pulse / polling update
    GENERANDO --> COMPLETADO: Evento completed / status === 'COMPLETADO'\n[Se genera archivo_id y url_editor]
    GENERANDO --> ERROR: Evento error / status === 'ERROR'\no timeout definitivo
    COMPLETADO --> [*]: Docente abre editor o descarta notificación
    ERROR --> [*]: Docente descarta notificación de error
```

### Flujo Asíncrono Completo: Cliente, BFF y Microservicio IA
```mermaid
sequenceDiagram
    autonumber
    actor Docente
    participant View as GenerarIaView / Widget
    participant Store as aiGenerationStore
    participant BFF as Astro BFF (/api/generate)
    participant AIService as FastAPI (ai-service)
    participant Editor as TemplateEditor

    Docente->>View: Configura parámetros y presiona "Generar con IA"
    View->>BFF: POST /api/generate/evaluation
    BFF->>AIService: POST /api/v1/generate/evaluation
    AIService-->>BFF: 202 Accepted { job_id, status: 'GENERANDO' }
    BFF-->>View: 202 Accepted { job_id }

    View->>Store: Registra trabajo en $activeAiGenerations (persiste en localStorage)
    View->>BFF: Abre EventSource /api/generate/events/[job_id]
    BFF->>AIService: Proxy stream SSE

    loop Transmisión de Progreso
        AIService-->>BFF: data: { pasoActual, descripcion, porcentaje }
        BFF-->>View: Evento 'step' -> Actualiza barra en Widget
    end

    alt Finalización Exitosa
        AIService-->>BFF: event: completed { archivo_id, url_editor }
        BFF-->>View: Evento 'completed'
        View->>Store: Marca estado = 'COMPLETADO'
        Docente->>View: Hace clic en "Abrir en Editor"
        View->>Editor: Redirige a /plantilla?archivoId=...
    else Error de Conexión en EventSource
        View->>BFF: GET /api/generate/status?job_id=... (Polling Fallback)
        BFF->>AIService: Consulta estado en memoria
        AIService-->>BFF: { status: 'COMPLETADO', archivo_id }
        BFF-->>View: Recupera trabajo exitosamente
    end
```

---

## Requirements

### Requirement: Encolamiento Asíncrono de Evaluaciones
El sistema DEBE (SHALL) permitir a los docentes solicitar la generación de pruebas y exámenes respondiendo con acuse inmediato (202 Accepted) para evitar bloqueos en el navegador.

#### Scenario: Petición válida de generación de evaluación
- **WHEN** un docente envía los parámetros requeridos (`ref_evaluacion`, `instrucciones`, `tipo_evaluacion`) mediante `AiService.startEvaluation`
- **THEN** el sistema encola la solicitud en el microservicio de IA y retorna inmediatamente `HTTP 202` con el `job_id` asignado.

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
- **WHEN** el docente envía `ref_evaluacion`, `tipo_instrumento = 'SOLUCIONARIO'`, y el contenido base `prueba_json` o identificador de archivo de referencia
- **THEN** el sistema encola el trabajo de generación del solucionario y retorna `HTTP 202` con el `job_id` asignado.

### Requirement: Transmisión y Procesamiento de Eventos de Progreso vía SSE
El sistema DEBE (SHALL) retransmitir el flujo continuo de Server-Sent Events desde el microservicio hacia el cliente, reflejando el avance porcentual y descriptivo en la interfaz.

#### Scenario: Recepción de eventos de etapa
- **WHEN** el microservicio emite un evento `step` durante el análisis de documentos o síntesis
- **THEN** el cliente actualiza el progreso en el widget visual mostrando el porcentaje y la descripción de la fase actual.

#### Scenario: Recepción de evento de finalización
- **WHEN** se recibe el evento `completed`
- **THEN** el cliente actualiza el estado a `COMPLETADO`, cierra la conexión EventSource y habilita el enlace directo hacia el editor de plantillas.

---

### Requirement: Recuperación de Estado ante Caídas de EventSource (Polling Fallback)
El sistema DEBE (SHALL) proveer un mecanismo de consulta REST de respaldo para rescatar el resultado si el flujo de eventos se interrumpe de forma inesperada.

#### Scenario: Interrupción del canal SSE durante la generación
- **WHEN** la conexión EventSource dispara un error de red y se cierra antes de recibir el evento `completed`
- **THEN** el cliente consulta automáticamente `/api/generate/status?job_id=...`, recuperando el identificador del archivo generado y concluyendo el trabajo sin fallos.

---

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

### Requirement: Vinculación y Desvinculación de Archivos como Contexto RAG
El sistema DEBE (SHALL) permitir a los docentes seleccionar qué archivos del curso deben emplearse como base documental para la generación asistida.

#### Scenario: Indexación de material de apoyo para el contexto
- **WHEN** el docente activa un archivo como contexto mediante `ContextService.indexFile`
- **THEN** el BFF solicita la fragmentación y vectorización del documento en el microservicio, actualizando `tabla_archivo.es_contexto_ia = true`.

#### Scenario: Desindexación y purga de vectores
- **WHEN** el docente desvincula un archivo del contexto de IA mediante `ContextService.unindexFile`
- **THEN** el sistema purga los vectores almacenados en `tabla_vector` y restablece el estado de indexación a `NOT_INDEXED`.

---

### Requirement: Manejo Resiliente de Desconexiones con el Microservicio de IA
El sistema DEBE (SHALL) interceptar fallos de comunicación entre el BFF Astro y el contenedor Docker de `ai-service`, entregando diagnósticos claros al usuario.

#### Scenario: Microservicio de IA detenido o no disponible
- **WHEN** el BFF intenta conectar con `ai-service` y se produce un error `ECONNREFUSED`
- **THEN** el sistema responde con `HTTP 503` informando que el microservicio de IA no está en ejecución y orientando al desarrollador o usuario a verificar los contenedores.

---

### Requirement: Compatibilidad de Esquemas de Plantillas con Campo Matrícula
El generador de scaffold y validador Pydantic del microservicio DEBE (SHALL) reconocer el campo `mostrar_matricula` en el bloque de datos del estudiante (`DatosEstudiantePayload`), asegurando coherencia bidireccional entre la estructura generada por el LLM y el lienzo del frontend.

#### Scenario: Generación determinista de scaffold con campo matrícula
- **WHEN** el servicio de generación crea los bloques deterministas institucionales para una evaluación o instrumento,
- **THEN** el bloque `DATOS_ESTUDIANTE` se instancia conforme al modelo Pydantic incluyendo `mostrar_matricula` con valor por defecto booleano.

### Requirement: Parametrización y Validación en Modales de Generación Asistida
El sistema DEBE (SHALL) proveer modales de parametrización claros para la generación de evaluaciones e instrumentos, presentando instrucciones conceptuales precisas, omitiendo sugerencias numéricas prefabricadas y restringiendo los archivos seleccionables según su rol pedagógico y su compatibilidad técnica de indexación vectorial.

#### Scenario: Generación de Instrumento restringida a documentos oficiales
- **WHEN** el docente abre el modal "Generar Instrumento de Evaluación" con IA
- **THEN** el selector de documento base filtra estrictamente archivos de tipo `DOCUMENTO`, e integra un selector opcional de material de apoyo restringido exclusivamente a archivos de tipo `APOYO` que cumplan la lista blanca de formatos indexables (`isIndexableFileType`) que se muestra únicamente cuando el tipo de instrumento seleccionado sea `'SOLUCIONARIO'` (ocultándose para rúbricas y pautas de cotejo).

#### Scenario: Instrucciones y placeholders orientados a conceptos pedagógicos
- **WHEN** el docente interactúa con el campo de instrucciones de generación
- **THEN** el sistema presenta etiquetas, textos explicativos y placeholders orientados a contenidos y objetivos pedagógicos conceptuales, sin mostrar botones de sugerencias numéricas prefabricadas.

#### Scenario: Estandarización de selector de contexto de apoyo en documentos de evaluación
- **WHEN** el docente abre el modal "Generar Documento de Evaluación" con IA
- **THEN** el selector de documentos de contexto filtra estrictamente archivos con `tipo_documento = 'APOYO'` que pertenezcan a la lista blanca de formatos indexables (`isIndexableFileType`), utiliza el componente estandarizado con insignias de estado de indexación e iconografía dinámica según el formato, omitiendo documentos de evaluación, instrumentos previos y formatos no indexables (como audio, video local, video web o ejecutables).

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

### Requirement: Generación de Solucionarios y Restricción de Alcance Pedagógico
El sistema DEBE (SHALL) generar solucionarios resolviendo exclusivamente preguntas de formato acotado a partir del documento base, absteniéndose de resolver proyectos integrales de software y anclando opcionalmente sus respuestas al material docente recuperado con RAG.

#### Scenario: Resolución de preguntas de examen delimitadas
- **WHEN** el documento base contiene preguntas de desarrollo conceptual, alternativas de selección múltiple o funciones simples de programación
- **THEN** el solucionario generado incluye las respuestas esperadas paso a paso, los criterios o puntajes asociados y se estructura en bloques de plantilla editables.

#### Scenario: Enunciado de proyecto de software sobredimensionado
- **WHEN** el documento base solicita la implementación de un proyecto completo de software o múltiples archivos interconectados
- **THEN** el sistema delimita la solución pedagógica proveyendo únicamente la estructura modular base o una función representativa individual, incorporando una nota explicativa pedagógica en lugar de desarrollar la solución completa del proyecto.

#### Scenario: Documento base proveniente de archivo subido
- **WHEN** el docente selecciona un archivo adjunto (PDF o DOCX) como documento base en lugar de una plantilla JSON
- **THEN** el sistema resuelve las preguntas mediante el analizador de documentos y genera las soluciones estructurándolas en bloques estándar de plantilla para permitir su posterior edición.

#### Scenario: Anclaje de respuestas al material de apoyo del docente (RAG)
- **WHEN** el docente selecciona uno o más archivos de tipo `APOYO` como contexto complementario
- **THEN** el sistema recupera mediante RAG los fragmentos pertinentes y vincula al LLM para formular las respuestas modelo, notación y justificaciones conforme a las enseñanzas de dicho material.

#### Scenario: Generación sin material de apoyo especificado (Fallback Autónomo)
- **WHEN** el docente no selecciona ningún archivo de apoyo en la parametrización
- **THEN** el sistema genera el solucionario resolviendo las preguntas a partir del documento base y el conocimiento general del modelo sin fallar ni bloquear el proceso.

### Requirement: Generación de Rúbricas Analíticas con Dimensionalidad Adaptativa (3 a 7 Niveles)
El servicio de IA DEBE (SHALL) adaptar las directrices del prompt del sistema y la validación del esquema JSON para que el LLM genere matrices de rúbrica con entre 3 y 7 niveles de desempeño, respetando la cardinalidad solicitada por el docente o deduciendo autónomamente la cantidad óptima en dicho rango según la complejidad evaluativa.

#### Scenario: Generación de rúbrica con cantidad explícita de niveles
- **WHEN** el docente o el payload de generación especifica una cantidad de columnas N (donde 3 <= N <= 7)
- **THEN** el prompt de IA instruye estrictamente generar una matriz con N niveles de desempeño graduados, validando que el objeto JSON resultante contenga exactamente N elementos en la lista `niveles` y que cada criterio tenga descriptores asociados para cada uno de dichos N niveles.

#### Scenario: Generación autónoma de rúbrica dentro del rango seguro
- **WHEN** no se especifica una cantidad fija de columnas para la rúbrica
- **THEN** el LLM selecciona pedagógicamente la cantidad de niveles adecuada entre 3 y 7 (priorizando la escala canónica de 5 niveles de la Universidad de Talca por defecto), garantizando que la suma de ponderaciones de los criterios totalice exactamente 100%.

#### Scenario: Rechazo de estructuras con cardinalidad fuera de rango
- **WHEN** la salida del LLM produce una matriz de rúbrica con menos de 3 o más de 7 niveles de desempeño
- **THEN** la capa de validación Pydantic del servicio de IA rechaza la estructura e instruye la autocorrección o fallback con la escala estándar de 5 niveles.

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

## 6. Hallazgos de Auditoría y Deuda Técnica (Audit Log)

- [ ] **DEBT-GEN-01 (Estimación de Tokens de Contexto en Modal):** Actualmente el modal de selección de archivos permite adjuntar múltiples documentos sin alertar si el volumen consolidado excederá el límite de tokens del modelo. Se recomienda calcular y mostrar un indicador de tamaño de contexto antes del envío.
- [ ] **DEBT-GEN-02 (Cancelación Remota de Trabajos):** Cuando el usuario descarta o cancela un trabajo desde la interfaz gráfica, se limpia el store local pero el microservicio de IA continúa la llamada al LLM en background. Debe implementarse un endpoint de cancelación `DELETE /api/generate/cancel/[job_id]` para abortar la llamada remota y ahorrar cuotas de API.
- [ ] **DEBT-GEN-03 (Sincronización de Cronómetro entre Pestañas):** El store guarda en `localStorage`, pero no implementa un escuchador del evento nativo `window.addEventListener('storage')`. Si se tienen dos pestañas abiertas, el cronómetro de segundos puede presentar un leve desfasaje visual entre ellas.

---

## 7. Mapeo de Código Fuente (Code Map)

- **Servicios Frontend de IA:**
  - [`frontend/src/services/ai/AiService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/ai/AiService.ts): Métodos de inicio asíncrono, suscripción EventSource SSE y wrappers de promesa.
  - [`frontend/src/services/ai/AiGenerationManager.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/ai/AiGenerationManager.ts): Gestor de ciclo de vida de generación en interfaces de usuario.
  - [`frontend/src/services/ai/ContextService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/ai/ContextService.ts): Enlace con endpoints de indexación y desindexación de contexto.
- **Gestión de Estado Reactivo:**
  - [`frontend/src/core/stores/aiGenerationStore.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/stores/aiGenerationStore.ts): Átomo `$activeAiGenerations`, persistencia en `localStorage` y sondeo periódico de respaldo.
- **Componentes de Interfaz de Generación:**
  - [`frontend/src/components/ia/GenerarIaView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/ia/GenerarIaView.tsx): Vista integral de generación asistida dentro de la evaluación.
  - [`frontend/src/components/ia/AiGenerationWidget.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/ia/AiGenerationWidget.tsx): Widget flotante global con barra de progreso porcentual y acceso al editor.
  - [`frontend/src/components/ia/modals/GenerarDocumentoModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/ia/modals/GenerarDocumentoModal.tsx): Modal de parametrización pedagógica de pruebas.
  - [`frontend/src/components/ia/modals/GenerarInstrumentoModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/ia/modals/GenerarInstrumentoModal.tsx): Modal de generación de rúbricas y pautas.
- **Rutas y Proxies BFF (Astro SSR):**
  - [`frontend/src/pages/api/generate/evaluation.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/api/generate/evaluation.ts): Proxy POST no bloqueante a FastAPI.
  - [`frontend/src/pages/api/generate/instrument.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/api/generate/instrument.ts): Proxy POST para instrumentos complementarios.
  - [`frontend/src/pages/api/generate/events/[job_id].ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/api/generate/events/[job_id].ts): Proxy streaming SSE bidireccional.
  - [`frontend/src/pages/api/generate/status.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/api/generate/status.ts): Endpoint de consulta REST de recuperación de estado.
  - [`frontend/src/pages/api/context/index.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/api/context/index.ts) y [`[id].ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/api/context/[id].ts): Endpoints de gestión de archivos de contexto.
- **Base de Datos:**
  - [`backend/dev/schema.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/schema.sql): Columnas `es_contexto_ia` y `estado_indexacion` en `tabla_archivo`.
