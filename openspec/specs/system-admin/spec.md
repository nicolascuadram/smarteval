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

El módulo de Administración del Sistema y Configuración de IA (`system-admin`) centraliza la gobernanza operativa, la gestión de la lista blanca y ciclo de vida del cuerpo docente, y el control arquitectónico de los servicios de Inteligencia Artificial en SmartEval.

Sus responsabilidades se dividen en dos pilares críticos:
1. **Administración de Docentes:** Autorización previa en `tabla_docente_autorizado` (`GET`/`POST`/`DELETE` en `/api/admin/docentes`), supervisión de registro efectivo y baja segura de cuentas `@utalca.cl` protegiendo asignaturas activas en `tabla_curso`.
2. **Gobernanza y Configuración de IA:** Panel de control para el administrador sobre el Singleton `tabla_configuracion_ia`, validando credenciales OpenRouter, seleccionando modelos multimodales (VLM), auditando el catálogo de LLMs y ejecutando migraciones dimensionales en caliente (`128..16000`) sobre `pgvector`.

---

### Bounded Context y Responsabilidades

- **Control de Acceso Administrativo:** Restricción estricta de rutas `/admin/*`, endpoints BFF `/api/admin/*` (incluyendo `config-ia.ts` y `docentes.ts`) a `rol === 'ADMIN'`, y protección interna de `/api/v1/admin/*` en `ai-service` mediante cabecera `X-Internal-Admin-Key`.
- **Lista Blanca y Nómina Docente:** Gestión unificada en `tabla_docente_autorizado` y `tabla_usuario` mediante `GET`, `POST` y `DELETE /api/admin/docentes` con `DocenteItemDTO` / `DocenteWithStats`, sin manipular contraseñas iniciales.
- **Baja y Desvinculación Protegida:** Validación preventiva de carga académica antes de eliminar a un docente registrado; bloqueo si figura como titular en `tabla_curso`, permitiendo revocar autorizaciones pendientes en `tabla_docente_autorizado`.
- **Enmascaramiento y Seguridad de Secretos:** Sanitización mandatoria de la API Key de OpenRouter (`sk-or-••••••••1234`) en lecturas cliente.
- **Validación en Vivo de Credenciales:** Verificación contra OpenRouter para auditar saldo, límites de crédito, tasa de peticiones y vigencia de la clave.
- **Sonda Dimensional y Migración Vectorial en Caliente:** Detección de dimensión (`128..16000`) y ejecución de `cambiar_dimension_embeddings` para reestructurar `tabla_vector` sin detener el sistema.

---

### Invariantes del Sistema

- `INV-ADM-01 (Autorización Estricta de Administrador):` Toda operación en `/api/admin/*` (incluyendo `/api/admin/config-ia` y `/api/admin/docentes`) exige sesión autenticada con `rol === 'ADMIN'` (`401`/`403`), y los endpoints `/api/v1/admin/*` de `ai-service` exigen la cabecera válida `X-Internal-Admin-Key`.
- `INV-ADM-02 (Dominio Institucional Exclusivo):` Las autorizaciones y cuentas con rol docente deben poseer obligatoriamente una dirección de correo terminada en `@utalca.cl`.
- `INV-ADM-03 (Protección de Integridad Docente-Cursos):` No se permite eliminar un usuario docente registrado si tiene al menos un curso asignado como titular en `tabla_curso` (`ref_docente`).
- `INV-ADM-04 (Nunca Exponer API Key Cruda):` El endpoint de consulta de configuración jamás emite el valor plano de `openrouter_api_key`; entrega `openrouter_api_key_masked` y `has_api_key`.
- `INV-ADM-05 (Consistencia Post-Migración Dimensional):` Al ejecutar `cambiar_dimension_embeddings` dentro del rango `128..16000`, todos los embeddings previos en `tabla_vector` son purgados y los archivos marcados como `NOT_INDEXED`.

---

### Contratos de Datos e Interfaces

```typescript
export interface ModeloLlmInfo {
    id: string;
    nombre: string;
    es_defecto: boolean;
    es_gratuito?: boolean;
    descripcion?: string;
}

export interface ConfiguracionIA {
    id: number;
    has_api_key: boolean;
    openrouter_api_key_masked?: string;
    modelo_embedding: string;
    dimension_embedding: number;
    modelo_vlm: string;
    modelo_llm_defecto: string;
    modelos_llm_disponibles: ModeloLlmInfo[];
    updated_at?: string;
}

export interface OpenRouterCatalogModel {
    id: string;
    name: string;
    description: string;
    context_length: number;
    is_free: boolean;
    is_embedding: boolean;
    is_vision?: boolean;
    is_multimodal: boolean;
    pricing?: {
        prompt: number;
        completion: number;
    };
}

export interface ValidateKeyResponse {
    valid: boolean;
    label?: string;
    usage?: number;
    limit?: number | null;
    is_free_tier?: boolean;
    rate_limit?: {
        requests?: number;
        interval?: string;
    };
    message?: string;
}

export interface ProbeEmbeddingResponse {
    model_id: string;
    detected_dimension: number;
    current_db_dimension: number;
    is_compatible: boolean;
    source?: string;
    warning?: string;
}

export interface DocenteItemDTO {
    id: string;
    correo: string;
    nombre_completo: string;
    registrado: boolean;
    cursos_count: number;
    created_at: string;
}
```

---

## Requirements

### Requirement: Control de Acceso y Autorización Exclusiva de Administrador
El sistema DEBE (SHALL) restringir `/admin/*` y `/api/admin/*` (incluyendo `config-ia.ts` y `docentes.ts`) exclusivamente a `rol === 'ADMIN'`, y proteger `/api/v1/admin/*` en `ai-service` mediante `X-Internal-Admin-Key`.

#### Scenario: Intento de acceso de usuario no administrador a panel o BFF
- **WHEN** un usuario con rol `DOCENTE`, `ESTUDIANTE` o sin sesión intenta invocar `/api/admin/*` o cargar `/admin/configuracion-ia`
- **THEN** el sistema retorna HTTP `401`/`403` en API o redirige al inicio correspondiente en páginas Astro.

#### Scenario: Llamada directa sin llave interna a ai-service admin
- **WHEN** un cliente invoca `/api/v1/admin/*` en `ai-service` sin una cabecera `X-Internal-Admin-Key` válida
- **THEN** `verify_internal_admin_key` rechaza la petición con HTTP `401` o `403`.

---

### Requirement: Gestión de Lista Blanca y Nómina Docente
El servicio administrativo DEBE (SHALL) gestionar la lista blanca `@utalca.cl` en `tabla_docente_autorizado` vía `GET`/`POST /api/admin/docentes` (`DocenteItemDTO`), validando dominio institucional y paginando sin manipular contraseñas.

#### Scenario: Autorización exitosa de un nuevo correo docente en lista blanca
- **WHEN** un administrador envía un correo `@utalca.cl` mediante `POST /api/admin/docentes`
- **THEN** el sistema almacena el registro en `tabla_docente_autorizado` en estado pendiente de registro y retorna `201`.

#### Scenario: Rechazo de correo no institucional en lista blanca
- **WHEN** un administrador intenta autorizar un correo externo o `@alumnos.utalca.cl`
- **THEN** el sistema rechaza la solicitud con HTTP `400` indicando que está reservada exclusivamente al dominio `@utalca.cl`.

#### Scenario: Auditoría de estado de registro docente
- **WHEN** el administrador consulta `GET /api/admin/docentes` en `/admin/docentes`
- **THEN** el sistema retorna la nómina unificada (`DocenteItemDTO[]`) indicando si cada correo está registrado (con `cursos_count`) o pendiente.

#### Scenario: Paginación de la tabla de docentes autorizados
- **WHEN** el administrador visualiza la nómina con más de 10 registros en `/admin/docentes`
- **THEN** la tabla segmenta a 10 docentes por página mediante `TableFooter` sin alterar el desplazamiento vertical.

---

### Requirement: Baja Protegida y Revocación de Docentes
El sistema DEBE (SHALL) impedir la baja de docentes con cursos asignados en `tabla_curso`, permitir eliminar credenciales/perfil cuando no tengan cursos y permitir revocar autorizaciones pendientes en `tabla_docente_autorizado`.

#### Scenario: Bloqueo de eliminación por cursos activos
- **WHEN** un administrador solicita `DELETE /api/admin/docentes` para un docente titular de 1 o más cursos en `tabla_curso`
- **THEN** el sistema cancela la operación y responde HTTP `400` informando la cantidad de cursos activos.

#### Scenario: Eliminación exitosa de docente registrado sin cursos
- **WHEN** se solicita eliminar un docente con rol `DOCENTE` y `cursos_count === 0`
- **THEN** el sistema elimina el registro de `auth.users`, `tabla_usuario` y `tabla_docente_autorizado`, confirmando con HTTP `200`.

#### Scenario: Revocación de autorización pendiente en lista blanca
- **WHEN** un administrador revoca mediante `DELETE /api/admin/docentes` un correo pre-autorizado que aún no completa su registro
- **THEN** el sistema elimina la entrada de `tabla_docente_autorizado` impidiendo su futuro autorregistro docente.

---

### Requirement: Enmascaramiento y Consulta Segura de Configuración de IA
El endpoint de configuración global DEBE (SHALL) retornar los parámetros del Singleton `tabla_configuracion_ia` ofuscando `openrouter_api_key` (`sk-or-••••••••1234`) para evitar fugas de secretos en el navegador.

#### Scenario: Lectura de configuración con clave activa
- **WHEN** el administrador accede a `/admin/configuracion-ia` y consulta `GET /api/admin/config-ia`
- **THEN** la respuesta incluye `has_api_key: true`, `openrouter_api_key_masked`, modelos activos y dimensión, omitiendo la clave en texto plano.

---

### Requirement: Validación Criptográfica en Vivo de Clave OpenRouter
El microservicio de IA DEBE (SHALL) verificar cualquier clave API contra `https://openrouter.ai/api/v1/auth/key`, reportando su validez, saldo consumido, límites y cuotas disponibles.

#### Scenario: Validación exitosa de API Key de OpenRouter
- **WHEN** se envía una clave API a `POST /api/v1/admin/validate-key`
- **THEN** el servicio consulta OpenRouter y retorna `{ valid: true, label, usage, is_free_tier }` con código `200`.

#### Scenario: Detección de clave revocada o inválida
- **WHEN** se suministra una clave no autorizada o caducada
- **THEN** el servicio recibe HTTP `401` de OpenRouter y responde `{ valid: false, message }` al cliente.

---

### Requirement: Catálogo Vivo y Caché de Modelos OpenRouter
El sistema DEBE (SHALL) consultar en tiempo real los catálogos de OpenRouter (`/models` y `/embeddings/models`) autenticados con la API Key activa, permitiendo invalidar caché con `force_refresh=true` y proveyendo respaldo ante fallos.

#### Scenario: Consulta y almacenamiento en caché del catálogo de OpenRouter
- **WHEN** el administrador despliega el selector o solicita actualizar el catálogo (con `force_refresh=true`)
- **THEN** `ai-service` consulta OpenRouter en paralelo con `Authorization: Bearer <api_key>`, clasifica LLMs, VLMs y embeddings, y actualiza la caché en memoria.

#### Scenario: Contingencia ante indisponibilidad de OpenRouter
- **WHEN** las llamadas externas a OpenRouter fallan por caída de red o timeout
- **THEN** el servicio entrega un catálogo de contingencia preconfigurado indicando el estado de respaldo.

---

### Requirement: Gobernanza e Integridad de Modelos LLM Habilitados
La interfaz administrativa DEBE (SHALL) presentar íntegramente la nómina de modelos LLM habilitados (`availableModels`) sin discrepancias respecto a su contador numérico y alertando sobre modelos ausentes del catálogo activo.

#### Scenario: Visualización íntegra y saneamiento de modelos LLM habilitados
- **WHEN** el administrador accede a la pestaña "Habilitados" en `LlmCatalogSection.tsx`
- **THEN** renderiza exactamente la cantidad indicada en el contador y marca con advertencia los modelos ausentes en OpenRouter para permitir su deshabilitación.

#### Scenario: Confirmación institucional al modificar modelos habilitados
- **WHEN** `LlmCatalogSection.tsx` o `EmbeddingSection.tsx` notifican eventos o solicitan confirmaciones destructivas
- **THEN** emplean `feedback` y `ConfirmDialog` de `@components/ui` en lugar de `alert()` o `window.confirm()`.

---

### Requirement: Sonda Dimensional y Migración Vectorial en Caliente
El subsistema DEBE (SHALL) listar modelos de embeddings de OpenRouter sin ingreso manual, validar compatibilidad dimensional (`128..16000`) y ejecutar `cambiar_dimension_embeddings` en PostgreSQL para modelos estándar o de alta dimensionalidad.

#### Scenario: Sonda dimensional de modelo compatible
- **WHEN** el administrador selecciona un modelo de embeddings y ejecuta la sonda dimensional
- **THEN** el sistema evalúa la dimensión (`128..16000`) por inferencia en vivo o registro conocido y reporta `is_compatible`.

#### Scenario: Migración dimensional en caliente hasta 2000 dimensiones
- **WHEN** se confirma migración a una dimensión en rango `128..2000` (ej. `1024` o `1536`)
- **THEN** `cambiar_dimension_embeddings` trunca `tabla_vector`, altera la columna a `VECTOR(nueva_dimension)`, recrea el índice HNSW y `match_documents`, actualiza `tabla_configuracion_ia` y marca archivos como `NOT_INDEXED`.

#### Scenario: Migración dimensional superior a 2000 dimensiones
- **WHEN** se confirma migración a una dimensión en rango `2001..16000` (ej. `3072` o `4096`)
- **THEN** `cambiar_dimension_embeddings` elimina el índice HNSW para evitar el error `54000`, altera a `VECTOR(nueva_dimension)` y habilita búsqueda exacta KNN acelerada por SIMD.

#### Scenario: Selección directa de modelo de embeddings desde catálogo dinámico
- **WHEN** el administrador explora los modelos de embeddings en `EmbeddingSection.tsx`
- **THEN** selecciona el modelo desde tarjetas con búsqueda y filtro de gratuitos sin requerir campos de texto manuales.

---

### Requirement: Selección Dinámica de Modelos de Visión Multimodal (VLM)
El sistema DEBE (SHALL) filtrar y listar los modelos con capacidad visual (`is_vision || is_multimodal`) del catálogo de OpenRouter para su selección directa en `VlmSection.tsx` sin campos manuales.

#### Scenario: Despliegue de catálogo dinámico de modelos de visión
- **WHEN** el administrador consulta la sección de Modelo de Visión Computacional (`VlmSection.tsx`)
- **THEN** el sistema filtra modelos con `m.is_vision || m.is_multimodal`, ofrece búsqueda y filtro de gratuitos, y destaca el modelo configurado.

#### Scenario: Selección directa de modelo de visión sin input manual
- **WHEN** el administrador selecciona un modelo de visión en el listado
- **THEN** actualiza el modelo VLM en el estado editable reflejando el cambio pendiente de guardado.

---

## Audit & Code Mapping

| Componente / Archivo | Rol en el Módulo |
| :--- | :--- |
| `frontend/src/pages/admin/index.astro` | Página de entrada y redirección del portal administrativo. |
| `frontend/src/layouts/AdminLayout.astro` | Layout administrativo con protección de sesión, onboarding y barra lateral. |
| `frontend/src/components/navigation/AdminSidebar.tsx` | Barra lateral de navegación del panel `ADMIN`. |
| `frontend/src/pages/admin/docentes/index.astro` | Página principal de gestión y supervisión de docentes. |
| `frontend/src/components/admin/DocentesList.tsx` | Lista reactiva de docentes con búsqueda, paginación y alta/baja. |
| `frontend/src/components/admin/CreateDocenteModal.tsx` | Modal para autorizar nuevos correos docentes `@utalca.cl` en lista blanca. |
| `frontend/src/services/access/AdminService.ts` | Servicio cliente para consultar, autorizar y eliminar docentes. |
| `frontend/src/pages/api/admin/docentes.ts` | Endpoint REST (`GET`/`POST`/`DELETE`) sobre `tabla_docente_autorizado` y `tabla_usuario`. |
| `frontend/src/pages/admin/configuracion-ia/index.astro` | Página de administración y gobernanza de Inteligencia Artificial. |
| `frontend/src/components/ia/admin/ConfiguracionIaView.tsx` | Panel interactivo principal de configuración global de IA, catálogo LLM y embeddings. |
| `frontend/src/components/ia/admin/ApiKeySection.tsx` | Visualización enmascarada y prueba en vivo de API Key OpenRouter. |
| `frontend/src/components/ia/admin/LlmCatalogSection.tsx` | Selector de modelo por defecto y gestor de lista blanca de LLMs para docentes. |
| `frontend/src/components/ia/admin/EmbeddingSection.tsx` | Gestión de modelo de embeddings, sonda dimensional y migración vectorial (`128..16000`). |
| `frontend/src/components/ia/admin/VlmSection.tsx` | Configuración del modelo de visión multimodal (`is_vision \|\| is_multimodal`). |
| `frontend/src/services/ai/AdminIaService.ts` | Fachada cliente para interactuar con los endpoints administrativos de IA. |
| `frontend/src/pages/api/admin/config-ia.ts` | Proxy BFF autenticado (`ADMIN`) entre Astro y `/api/v1/admin/*` de `ai-service`. |
| `ai-service/api/v1/admin.py` | Endpoints FastAPI (`/api/v1/admin/*`) protegidos con `X-Internal-Admin-Key`. |
| `ai-service/services/config_service.py` | Servicio de lectura/escritura del Singleton `tabla_configuracion_ia`, caché y enmascaramiento. |
| `backend/dev/schema.sql` (L184, L765-L854) | DDL de `tabla_docente_autorizado`, `tabla_configuracion_ia` y RPC `cambiar_dimension_embeddings`. |
| `backend/dev/rls_policies.sql` (L823-L863) | Políticas RLS `admin_manage_config_ia` y `"Admin gestiona docentes autorizados"`. |
| `frontend/src/test/AdminIaService.test.ts` | Suite Vitest de pruebas unitarias para `AdminIaService`. |
| `ai-service/tests/test_admin_config.py` | Suite Pytest de 16 funciones (29 casos de prueba) para configuración, `X-Internal-Admin-Key`, sondas y catálogos. |
