# Spec Delta: system-admin

## MODIFIED Requirements

### Requirement: Catálogo Vivo y Gobernanza de Modelos LLM
El sistema DEBE (SHALL) consultar en tiempo real los catálogos de OpenRouter mediante la autenticación de la API Key activa del sistema, clasificando dinámicamente modelos generativos (LLMs), modelos de visión (VLMs) y modelos de embeddings. Además, el servicio DEBE permitir invalidar la caché en memoria ante una solicitud de actualización explícita, y la interfaz DEBE presentar de forma íntegra y sin discrepancias numéricas la nómina de modelos generativos habilitados para los docentes, alertando sobre modelos configurados que no figuren en el catálogo activo de OpenRouter.

#### Scenario: Consulta y almacenamiento en caché del catálogo de OpenRouter
- **WHEN** el administrador despliega el selector de modelos o solicita actualizar el catálogo en `/admin/configuracion-ia` (opcionalmente con `force_refresh=true`),
- **THEN** el servicio realiza peticiones HTTP a `https://openrouter.ai/api/v1/models` y `https://openrouter.ai/api/v1/embeddings/models` inyectando la cabecera `Authorization: Bearer <api_key>` activa, gestiona la caché en memoria y retorna el catálogo unificado y clasificado.

#### Scenario: Visualización íntegra y saneamiento de modelos LLM habilitados
- **WHEN** el administrador accede a la pestaña "Habilitados" en el panel de modelos generativos,
- **THEN** el sistema renderiza directamente cada uno de los modelos presentes en la lista de modelos habilitados (`availableModels`), garantizando que la cantidad de filas mostradas sea exactamente igual al contador numérico del botón, e identificando con una advertencia visual aquellos modelos que no estén presentes en el catálogo activo de OpenRouter para permitir su deshabilitación.

#### Scenario: Contingencia ante indisponibilidad de OpenRouter
- **WHEN** las llamadas externas a OpenRouter fallan por caída de red, timeout o error de proveedor,
- **THEN** el servicio captura el error y entrega un catálogo de contingencia preconfigurado (con modelos generativos, de visión y de embeddings esenciales) indicando el estado de respaldo.

---

### Requirement: Sonda Dimensional y Migración Vectorial en Caliente
El subsistema DEBE (SHALL) listar dinámicamente los modelos de embeddings provistos por OpenRouter permitiendo su selección directa sin requerir el ingreso manual de identificadores de texto, comprobar la compatibilidad dimensional contra la dimensión actual de `tabla_vector`, y proveer la ejecución segura del procedimiento almacenado `cambiar_dimension_embeddings` para adaptar PostgreSQL y `pgvector` cuando se seleccione un modelo con distinta dimensión.

#### Scenario: Sonda dimensional de modelo compatible
- **WHEN** el administrador selecciona un nuevo modelo de embeddings desde el catálogo dinámico de OpenRouter y ejecuta la sonda dimensional,
- **THEN** el sistema evalúa la dimensión mediante inferencia de prueba o registro conocido y certifica si es compatible con la dimensión actual de `tabla_vector`.

#### Scenario: Migración dimensional en caliente en base de datos
- **WHEN** el administrador confirma la migración hacia una nueva dimensión vectorial requerida por el modelo seleccionado (ej: 1024),
- **THEN** el backend ejecuta la función RPC `cambiar_dimension_embeddings`, la cual trunca `tabla_vector`, altera el tipo de columna a `VECTOR(nueva_dimension)`, recrea la función `match_documents`, actualiza `tabla_configuracion_ia` e invalida el estado de indexación de todos los archivos (`NOT_INDEXED`).

#### Scenario: Selección directa de modelo de embeddings desde catálogo dinámico
- **WHEN** el administrador explora los modelos de embeddings en el panel de configuración de IA,
- **THEN** el sistema presenta el catálogo dinámico de modelos de embeddings obtenido de OpenRouter con opciones de búsqueda y filtro por modelos gratuitos, permitiendo seleccionar el modelo activo con un solo clic sobre la tarjeta o fila correspondiente sin requerir campos de texto manuales.

---

## ADDED Requirements

### Requirement: Selección Dinámica de Modelos de Visión Multimodal (VLM)
El sistema DEBE (SHALL) listar de manera dinámica todos los modelos multimodales con capacidad de procesamiento de imagen (`image in input_modalities`) disponibles en el catálogo de OpenRouter, permitiendo su selección directa e interactiva por el administrador para el análisis y transcripción de material visual pedagógico (diagramas, gráficos y esquemas) en el módulo RAG, eliminando la necesidad de ingresar manualmente identificadores en campos de texto libre.

#### Scenario: Despliegue de catálogo dinámico de modelos de visión
- **WHEN** el administrador consulta la sección de Modelo de Visión Computacional (VLM),
- **THEN** el sistema despliega el catálogo de modelos multimodales obtenido de OpenRouter, ofreciendo barra de búsqueda, filtro para modelos gratuitos y destacando visualmente el modelo actualmente configurado.

#### Scenario: Selección directa de modelo de visión sin input manual
- **WHEN** el administrador hace clic sobre una tarjeta o fila de un modelo de visión disponible en el listado,
- **THEN** el sistema actualiza de inmediato el modelo VLM seleccionado en el estado editable sin requerir campos de texto manuales, reflejando el cambio pendiente de guardado en el panel.
