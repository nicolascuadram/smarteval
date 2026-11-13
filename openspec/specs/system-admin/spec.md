---
module: system-admin
subsystem: management
criticality: high
status: living
tags:
  - admin
  - user-management
  - ai-config
  - openrouter
  - pgvector-migration
---

# Administración del Sistema y Configuración de IA (system-admin)

## Purpose

El módulo de Administración del Sistema y Configuración de IA (`system-admin`) centraliza la gobernanza operativa, la gestión del ciclo de vida del cuerpo docente y el control arquitectónico de los servicios de Inteligencia Artificial en SmartEval.

Sus responsabilidades se dividen en dos pilares críticos:
1. **Administración de Docentes:** Alta, supervisión y baja segura de cuentas de profesores con correo institucional `@utalca.cl`, garantizando la integridad referencial con asignaturas y eliminando discrepancias entre `auth.users` de Supabase y `tabla_usuario`.
2. **Gobernanza y Configuración de IA:** Panel de control para el administrador que gestiona el patrón Singleton de configuración (`tabla_configuracion_ia`), permitiendo la validación criptográfica de credenciales OpenRouter, selección de modelos multimodales (VLM), auditoría del catálogo de LLMs para el cuerpo docente y ejecución de migraciones dimensionales en caliente sobre la infraestructura vectorial de PostgreSQL (`pgvector`).

---

### Bounded Context y Responsabilidades

- **Control de Acceso Administrativo:** Restricción estricta de rutas `/admin/*` y endpoints `/api/admin/*` exclusivamente a usuarios con rol `ADMIN`.
- **Aprovisionamiento de Cuentas Docentes:** Creación desatendida mediante API administrativa de Supabase (`admin.createUser`), impidiendo la alteración de la sesión activa del administrador y sincronizando de inmediato el perfil en `tabla_usuario`.
- **Baja y Desvinculación Protegida:** Validación preventiva de carga académica antes de eliminar a un docente; bloqueo de la acción si el docente figura como titular en `tabla_curso`.
- **Enmascaramiento y Seguridad de Secretos:** Sanitización mandatoria de la API Key de OpenRouter, retornando máscaras (`sk-or-••••••••1234`) en lecturas cliente e impidiendo la fuga de credenciales.
- **Validación en Vivo de Credenciales:** Verificación en tiempo real contra los servidores de OpenRouter para auditar saldo, límites de crédito, tasa de peticiones y vigencia de la clave.
- **Sonda Dimensional y Migración Vectorial en Caliente:** Detección de la dimensión vectorial real de modelos de embedding (vía generación en vivo o catálogo de fallback) y ejecución del procedimiento almacenado `cambiar_dimension_embeddings` para reestructurar `tabla_vector` sin detener el sistema.

---

### Invariantes del Sistema

- `INV-ADM-01 (Autorización Estricta de Administrador):` Ninguna operación de creación/eliminación de docentes ni actualización de configuración de IA puede ejecutarse sin un token válido de un usuario con `rol = 'ADMIN'`.
- `INV-ADM-02 (Dominio Institucional Exclusivo):` Las cuentas creadas con rol docente deben poseer obligatoriamente una dirección de correo terminada en `@utalca.cl`.
- `INV-ADM-03 (Protección de Integridad Docente-Cursos):` No se permite eliminar un usuario docente si tiene al menos un curso asignado como titular en `tabla_curso` (`ref_docente`).
- `INV-ADM-04 (Nunca Exponer API Key Cruda):` El endpoint de consulta de configuración jamás debe emitir el valor plano de `openrouter_api_key`. Toda respuesta debe entregar la clave ofuscada y el flag booleano `has_api_key`.
- `INV-ADM-05 (Consistencia Post-Migración Dimensional):` Al cambiar la dimensión vectorial mediante `cambiar_dimension_embeddings`, todos los embeddings previos en `tabla_vector` deben ser purgados y los archivos marcados como `NOT_INDEXED` para forzar su re-indexación coherente.

---

### Contratos de Datos e Interfaces

```typescript
export interface ConfiguracionIA {
    id: number;
    openrouter_api_key?: string;
    openrouter_api_key_masked?: string;
    has_api_key: boolean;
    modelo_embedding: string;
    dimension_embedding: number;
    modelo_vlm: string;
    modelo_llm_defecto: string;
    modelos_llm_disponibles: ModeloLlmInfo[];
    updated_at?: string;
    updated_by?: string;
}

export interface ModeloLlmInfo {
    id: string;
    nombre: string;
    descripcion?: string;
    es_defecto: boolean;
    es_gratuito: boolean;
}

export interface ValidateKeyResponse {
    valid: boolean;
    label?: string;
    usage?: number;
    limit?: number | null;
    is_free_tier?: boolean;
    rate_limit?: Record<string, any>;
    message?: string;
}

export interface ProbeEmbeddingResponse {
    model_id: string;
    detected_dimension: number;
    current_db_dimension: number;
    is_compatible: boolean;
    source: 'live_probe' | 'known_registry';
    warning?: string;
}

export interface CreateDocenteDTO {
    nombreCompleto: string;
    correo: string;
    password: string;
}
```

---

## Requirements

### Requirement: Control de Acceso y Autorización Exclusiva de Administrador
El sistema DEBE (SHALL) restringir el acceso a todas las rutas `/admin/*`, vistas de administración y endpoints `/api/admin/*` exclusivamente a usuarios con rol `ADMIN`, denegando el acceso a docentes, ayudantes y estudiantes.

#### Scenario: Intento de acceso de usuario no administrador a panel de control
- **WHEN** un usuario con rol `DOCENTE` o `ESTUDIANTE` intenta invocar un endpoint bajo `/api/admin/*` o cargar `/admin/configuracion-ia`,
- **THEN** el sistema intercepta la petición, verifica el perfil en `tabla_usuario` y retorna código de respuesta HTTP 403 Forbidden o redirige al inicio correspondiente.

---

### Requirement: Alta Segura y Aprovisionamiento de Cuentas Docentes
El servicio de administración DEBE (SHALL) permitir al administrador gestionar la lista blanca de correos docentes `@utalca.cl` autorizados (`tabla_docente_autorizado`), validando el dominio institucional y permitiendo auditar la nómina de forma paginada sin manipular contraseñas iniciales.

#### Scenario: Creación exitosa de un nuevo docente institucional
- **WHEN** un administrador envía los datos de autorización para un nuevo docente institucional con correo `@utalca.cl`
- **THEN** el sistema registra el correo en la lista blanca de docentes autorizados (`tabla_docente_autorizado`) con estado pendiente de registro.

#### Scenario: Rechazo de correo no institucional
- **WHEN** se intenta registrar o autorizar un docente con un correo no corporativo (ej: `docente@gmail.com` o `@alumnos.utalca.cl`)
- **THEN** el sistema rechaza la solicitud con código HTTP 400 y mensaje de validación de dominio institucional.

#### Scenario: Incorporación de correo a la lista blanca docente
- **WHEN** un administrador ingresa una dirección de correo terminada en `@utalca.cl` para habilitar a un nuevo docente
- **THEN** el sistema valida el dominio, almacena el registro en `tabla_docente_autorizado` y lo presenta en estado pendiente de registro.

#### Scenario: Rechazo de correo no institucional en lista blanca
- **WHEN** un administrador intenta agregar a la lista blanca un correo que no pertenece al dominio `@utalca.cl`
- **THEN** el sistema rechaza la solicitud con código HTTP 400 informando que la lista blanca está reservada exclusivamente para el cuerpo docente `@utalca.cl`.

#### Scenario: Auditoría de estado de registro docente
- **WHEN** el administrador consulta el listado de docentes autorizados en `/admin/docentes`
- **THEN** el sistema retorna la nómina identificando para cada correo si se encuentra registrado (con cuenta activa y estadísticas de asignaturas) o en espera de registro por parte del profesor.

#### Scenario: Paginación de la tabla de docentes autorizados
- **WHEN** el administrador visualiza la nómina de docentes con más de 10 registros en `/admin/docentes`
- **THEN** la tabla segmenta a 10 docentes por página integrando controles de navegación interactivos en `TableFooter` sin alterar el desplazamiento vertical.

### Requirement: Baja Protegida de Cuentas Docentes
El sistema DEBE (SHALL) impedir la eliminación de cualquier docente que mantenga cursos asignados como titular, y permitir la eliminación coordinada de credenciales (`auth.users`) y perfil (`tabla_usuario`) únicamente cuando el docente no tenga asignaturas a cargo.

#### Scenario: Bloqueo de eliminación por cursos activos
- **WHEN** un administrador solicita eliminar a un docente que posee 1 o más cursos registrados en `tabla_curso`,
- **THEN** el sistema cancela la operación y responde con código HTTP 400 informando el número de cursos activos que impiden el borrado.

#### Scenario: Eliminación exitosa de docente sin cursos
- **WHEN** se solicita eliminar a un docente con rol `DOCENTE` sin asignaturas asignadas,
- **THEN** el sistema elimina el registro de `auth.users`, purga la fila correspondiente en `tabla_usuario` y confirma la operación con código HTTP 200.

---

### Requirement: Enmascaramiento y Consulta Segura de Configuración de IA
El endpoint de configuración global DEBE (SHALL) retornar los parámetros del Singleton de IA asegurando que la clave secreta `openrouter_api_key` se entregue ofuscada (`sk-or-••••••••1234`) para evitar fugas de información sensible en el navegador.

#### Scenario: Lectura de configuración con clave activa
- **WHEN** el administrador accede a `/admin/configuracion-ia` y el servicio consulta `/api/admin/config-ia`,
- **THEN** la respuesta incluye `has_api_key: true`, el valor enmascarado `openrouter_api_key_masked`, el modelo de embeddings activo, la dimensión actual y el catálogo de modelos, omitiendo por completo el valor en texto plano de la clave.

---

### Requirement: Validación Criptográfica en Vivo de Clave OpenRouter
El microservicio de IA DEBE (SHALL) verificar cualquier clave API contra el endpoint oficial de autenticación de OpenRouter (`https://openrouter.ai/api/v1/auth/key`), reportando su validez, saldo consumido, límites y cuotas disponibles.

#### Scenario: Validación exitosa de API Key de OpenRouter
- **WHEN** se envía una clave API a `/api/v1/admin/validate-key`,
- **THEN** el servicio realiza la llamada HTTP a OpenRouter, procesa los metadatos de respuesta y retorna `{ valid: true, label, usage, is_free_tier }` con código 200.

#### Scenario: Detección de clave revocada o inválida
- **WHEN** se suministra una clave no autorizada o caducada,
- **THEN** el servicio recibe código HTTP 401 de OpenRouter y responde al cliente con `{ valid: false, message: 'Clave API inválida o revocada...' }`.

---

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
El subsistema DEBE (SHALL) listar dinámicamente los modelos de embeddings provistos por OpenRouter permitiendo su selección directa sin requerir el ingreso manual de identificadores de texto, comprobar la compatibilidad dimensional contra la dimensión actual de `tabla_vector`, y proveer la ejecución segura del procedimiento almacenado `cambiar_dimension_embeddings` para adaptar PostgreSQL y `pgvector` tanto para modelos estándar como de alta dimensionalidad (> 2000 dimensiones).

#### Scenario: Sonda dimensional de modelo compatible
- **WHEN** el administrador selecciona un nuevo modelo de embeddings desde el catálogo dinámico de OpenRouter y ejecuta la sonda dimensional,
- **THEN** el sistema evalúa la dimensión mediante inferencia de prueba o registro conocido y certifica si es compatible con la dimensión actual de `tabla_vector`.

#### Scenario: Migración dimensional en caliente en base de datos
- **WHEN** el administrador confirma la migración hacia una nueva dimensión vectorial requerida por el modelo seleccionado menor o igual a 2000 dimensiones (ej: 1024 o 1536),
- **THEN** el backend ejecuta la función RPC `cambiar_dimension_embeddings`, la cual trunca `tabla_vector`, altera la columna a `VECTOR(nueva_dimension)`, recrea el índice HNSW `idx_contexto_embeddings_hnsw`, recrea la función `match_documents`, actualiza `tabla_configuracion_ia` e invalida el estado de indexación de todos los archivos (`NOT_INDEXED`).

#### Scenario: Migración dimensional hacia modelos de alta dimensionalidad (> 2000 dimensiones)
- **WHEN** el administrador confirma la migración hacia una dimensión vectorial superior a 2.000 dimensiones (ej: 2048, 3072, 4096 o hasta 16000),
- **THEN** la función RPC `cambiar_dimension_embeddings` elimina previamente el índice HNSW para prevenir el error `54000`, altera la columna a `VECTOR(nueva_dimension)` sin recrear HNSW, actualiza `tabla_configuracion_ia` y permite que las búsquedas vectoriales se ejecuten mediante búsqueda exacta KNN acelerada por hardware (SIMD) con 100% de precisión.

#### Scenario: Selección directa de modelo de embeddings desde catálogo dinámico
- **WHEN** el administrador explora los modelos de embeddings en el panel de configuración de IA,
- **THEN** el sistema presenta el catálogo dinámico de modelos de embeddings obtenido de OpenRouter con opciones de búsqueda y filtro por modelos gratuitos, permitiendo seleccionar el modelo activo con un solo clic sobre la tarjeta o fila correspondiente sin requerir campos de texto manuales.

### Requirement: Selección Dinámica de Modelos de Visión Multimodal (VLM)
El sistema DEBE (SHALL) listar de manera dinámica todos los modelos multimodales con capacidad de procesamiento de imagen (`image in input_modalities`) disponibles en el catálogo de OpenRouter, permitiendo su selección directa e interactiva por el administrador para el análisis y transcripción de material visual pedagógico (diagramas, gráficos y esquemas) en el módulo RAG, eliminando la necesidad de ingresar manualmente identificadores en campos de texto libre.

#### Scenario: Despliegue de catálogo dinámico de modelos de visión
- **WHEN** el administrador consulta la sección de Modelo de Visión Computacional (VLM),
- **THEN** el sistema despliega el catálogo de modelos multimodales obtenido de OpenRouter, ofreciendo barra de búsqueda, filtro para modelos gratuitos y destacando visualmente el modelo actualmente configurado.

#### Scenario: Selección directa de modelo de visión sin input manual
- **WHEN** el administrador hace clic sobre una tarjeta o fila de un modelo de visión disponible en el listado,
- **THEN** el sistema actualiza de inmediato el modelo VLM seleccionado en el estado editable sin requerir campos de texto manuales, reflejando el cambio pendiente de guardado en el panel.

## Audit & Code Mapping

| Componente / Archivo | Rol en el Módulo |
| :--- | :--- |
| `frontend/src/pages/admin/docentes/index.astro` | Página principal de gestión y supervisión de docentes. |
| `frontend/src/components/admin/DocentesList.tsx` | Lista reactiva de docentes con búsqueda, estadísticas y modal de creación/eliminación. |
| `frontend/src/components/admin/CreateDocenteModal.tsx` | Formulario modal para registrar nuevos docentes con validación de correo `@utalca.cl`. |
| `frontend/src/pages/api/admin/docentes.ts` | Endpoint REST para creación (`POST`) y baja (`DELETE`) protegida de docentes mediante Supabase Admin API. |
| `frontend/src/pages/admin/configuracion-ia/index.astro` | Página de administración y gobernanza de Inteligencia Artificial. |
| `frontend/src/components/ia/admin/ConfiguracionIaView.tsx` | Panel interactivo principal de configuración global de IA, catálogo LLM y embeddings. |
| `frontend/src/components/ia/admin/ApiKeySection.tsx` | Componente de UI para visualización enmascarada y prueba en vivo de API Key OpenRouter. |
| `frontend/src/components/ia/admin/LlmCatalogSection.tsx` | Selector de modelo por defecto y gestor de lista blanca de LLMs para docentes. |
| `frontend/src/components/ia/admin/EmbeddingSection.tsx` | Gestión de modelo de embeddings, sonda dimensional y botón de migración vectorial. |
| `frontend/src/components/ia/admin/VlmSection.tsx` | Configuración del modelo de visión multimodal (VLM) para análisis de imágenes en pautas. |
| `frontend/src/services/ai/AdminIaService.ts` | Fachada cliente para interactuar con los endpoints administrativos de IA. |
| `frontend/src/pages/api/admin/config-ia.ts` | Proxy REST entre el cliente Astro y los endpoints administrativos de `ai-service`. |
| `ai-service/api/v1/admin.py` | Endpoints FastAPI para catálogo OpenRouter, validación de keys, sonda dimensional y migración. |
| `ai-service/services/config_service.py` | Servicio de lectura/escritura del Singleton `tabla_configuracion_ia`, caché y enmascaramiento. |
| `backend/dev/schema.sql` (L672-746) | DDL de `tabla_configuracion_ia`, valor por defecto Singleton y función RPC `cambiar_dimension_embeddings`. |
| `backend/dev/rls_policies.sql` (L586-604) | Regla RLS `admin_manage_config_ia` que restringe el acceso al Singleton solo a rol `ADMIN`. |
| `ai-service/tests/test_admin_config.py` | Suite de 7 pruebas unitarias con Pytest que validan sanitización, claves y sondas dimensionales. |
