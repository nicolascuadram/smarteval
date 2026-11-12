---
module: file-management
subsystem: academic-management
version: 1.0.0
status: stable
owner_agent_role: feature-developer
criticality: high
dependencies:
  - backend/dev/schema.sql#tabla_archivo
  - backend/dev/storage-bucket.sql#material-evaluaciones
  - backend/dev/rls_policies.sql
  - openspec/specs/evaluation-lifecycle/spec.md
  - openspec/specs/academic-courses/spec.md
---

# Capacidad: Gestión de Archivos y Materiales del Dispositivo (file-management)

## Purpose
Administrar la subida, almacenamiento seguro en buckets privados, metadatos, ciclo de visibilidad (`OCULTO`, `VISIBLE`, `PROGRAMADO`), enlaces multimedia externos y entrega controlada mediante endpoints proxy de los materiales de estudio e instrumentos de evaluación en SmartEval.

---

## 1. Bounded Context y Límites de Responsabilidad

### Responsabilidades Primarias
- Gestionar la carga física multipart de archivos locales desde el dispositivo hacia el bucket privado de Supabase Storage (`material-evaluaciones`), asegurando la unicidad de rutas (`storage_path`).
- Registrar los metadatos descriptivos en `tabla_archivo`: nombre legible, tipo MIME, origen (`SUBIDO`, `MANUAL`, `PLANTILLA`, `IA`) y categorización pedagógica (`DOCUMENTO`, `INSTRUMENTO`, `APOYO`).
- Aplicar la **guarda de dependencia de visibilidad**: ningún archivo puede transicionar ni crearse en estado `VISIBLE` si la evaluación contenedora (`ref_evaluacion`) se encuentra en estado `OCULTO`.
- Administrar el ciclo de visibilidad programada (`PROGRAMADO`), donde el archivo se mantiene restringido hasta que el reloj del sistema supera `fecha_disponibilidad`.
- Preservar una copia de respaldo limpia (`_raw.pdf`) para todo documento PDF subido, permitiendo inyectar, remover o recolocar estampas de códigos QR de forma no destructiva (`reprocessPdfQr`).
- Registrar recursos y enlaces externos (videos de YouTube o Vimeo) como archivos de apoyo multimedia sin consumo de almacenamiento físico.
- Proveer endpoints proxy BFF seguros para previsualización y descarga (`/api/archivos/[id]` para estudiantes y `/api/docente/archivos/[id]` para el equipo docente), verificando listas blancas de acceso y políticas RLS.
- Despachar eventos de notificación contextuales (`PAUTA_PUBLICADA` para instrumentos y `MATERIAL_PUBLICADO` para documentos regulares) al momento de liberar visibilidad.
- Eliminar de forma atómica y coordinada el registro de base de datos y los binarios asociados en Storage (incluyendo la copia `_raw.pdf`).

### Fuera de Alcance (Non-Goals)
- No realiza la indexación vectorial, chunking ni embeddings para el motor RAG (responsabilidad de `ai-rag-service`).
- No gestiona el editor de plantillas visuales ni la manipulación de bloques JSON (responsabilidad de `template-builder`).
- No administra los estados globales de la evaluación ni su ponderación (responsabilidad de `evaluation-lifecycle`).

---

## 2. Contratos de Datos e Interfaces

### Tipos de Dominio (TypeScript)
```typescript
export type TipoDocumentoAcademico = 'DOCUMENTO' | 'INSTRUMENTO' | 'APOYO';
export type OrigenDocumento = 'SUBIDO' | 'PLANTILLA' | 'IA' | 'MANUAL';
export type EstadoVisibilidadArchivo = 'OCULTO' | 'VISIBLE' | 'PROGRAMADO';
export type EstadoIndexacion = 'NOT_INDEXED' | 'PROCESSING' | 'INDEXED' | 'FAILED';
export type QrCornerPosition = 'TOP_LEFT' | 'TOP_RIGHT' | 'BOTTOM_LEFT' | 'BOTTOM_RIGHT';

export interface Archivo {
    id: string; // UUID v4
    ref_evaluacion: string;
    ref_gestor: string;
    nombre: string;
    tipo_mime: string;
    storage_path: string;
    tipo_documento: TipoDocumentoAcademico;
    origen: OrigenDocumento;
    qr_inyectado: boolean;
    estado_visibilidad: EstadoVisibilidadArchivo;
    fecha_disponibilidad?: string | null;
    datos_plantilla?: any | null;
    es_contexto_ia: boolean;
    estado_indexacion: EstadoIndexacion;
    created_at: string;
    updated_at: string;
    gestor?: Usuario;
    evaluacion?: Evaluacion;
    chunks_count?: number;
}

export interface UpdateFileDTO {
    nombre?: string;
    tipo_documento?: TipoDocumentoAcademico;
    estado_visibilidad?: EstadoVisibilidadArchivo;
    fecha_disponibilidad?: string | null;
    qr_inyectado?: boolean;
    es_contexto_ia?: boolean;
    estado_indexacion?: EstadoIndexacion;
}
```

### Contratos de Persistencia (PostgreSQL / Supabase Storage)
- **`public.tabla_archivo`:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`.
  - `ref_evaluacion UUID NOT NULL REFERENCES public.tabla_evaluacion(id) ON DELETE CASCADE`.
  - `ref_gestor UUID NOT NULL REFERENCES public.tabla_usuario(id) ON DELETE CASCADE`.
  - `nombre VARCHAR(255) NOT NULL`.
  - `tipo_mime VARCHAR(100) NOT NULL`.
  - `storage_path TEXT NOT NULL UNIQUE`.
  - `tipo_documento public.tipo_documento_academico NOT NULL`.
  - `origen public.origen_documento NOT NULL DEFAULT 'SUBIDO'`.
  - `qr_inyectado BOOLEAN NOT NULL DEFAULT FALSE`.
  - `estado_visibilidad public.estado_visibilidad_archivo NOT NULL DEFAULT 'OCULTO'`.
  - `fecha_disponibilidad TIMESTAMPTZ`.
  - `es_contexto_ia BOOLEAN NOT NULL DEFAULT FALSE`.
  - `estado_indexacion public.estado_indexacion NOT NULL DEFAULT 'NOT_INDEXED'`.
  - `CONSTRAINT chk_archivo_datos_plantilla CHECK (datos_plantilla IS NULL OR origen IN ('PLANTILLA', 'IA'))`.
- **Bucket Supabase Storage:** `material-evaluaciones`
  - Visibilidad: Privada (`public: false`).
  - Límite de tamaño: 50 MB (`52428800 bytes`).
  - Convención de rutas: `evaluaciones/{ref_evaluacion}/{timestamp}_{sanitized_name}`.
  - Copia raw de respaldo: `{ruta_sin_extension}_raw.pdf`.

---

## 3. Invariantes Críticas del Sistema

> [!IMPORTANT]
> Reglas técnicas y de seguridad inviolables del dominio de archivos:

- **INV-FILE-01 (Guarda de Dependencia de Visibilidad):** Ningún archivo puede crearse ni actualizarse al estado `VISIBLE` si la evaluación asociada (`tabla_evaluacion.estado`) se encuentra en `OCULTO`. Cualquier intento es rechazado tanto en la capa de servicios (`FileService.ts`) como en las políticas RLS de PostgreSQL.
- **INV-FILE-02 (Unicidad y Resistencia de Storage Path):** La ruta física `storage_path` es estrictamente única a nivel de base de datos (`uq_storage_path`) para evitar sobreescrituras involuntarias entre versiones o evaluaciones distintas.
- **INV-FILE-03 (Copia Raw de Respaldo para PDFs):** Al subir cualquier archivo PDF, el sistema almacena simultáneamente la versión activa estampada y una copia limpia con sufijo `_raw.pdf` en Storage. Esta copia permite que el docente alterne, mueva o elimine la estampa del código QR sin pérdida de calidad ni necesidad de re-subir el archivo original.
- **INV-FILE-04 (Consistencia de Disponibilidad Programada):** Si un archivo se marca como `PROGRAMADO`, debe proveerse una `fecha_disponibilidad` válida a futuro. Si el estado cambia a `OCULTO` o `VISIBLE`, la `fecha_disponibilidad` debe ser purgada (`null`).
- **INV-FILE-05 (Rollback Atómico en Falla de Inserción):** Si la carga física en Supabase Storage concluye exitosamente pero la inserción del metadato en `tabla_archivo` falla (por ejemplo, por error de red o restricción de integridad), el sistema elimina inmediatamente el archivo recién subido del bucket para evitar almacenar objetos huérfanos.
- **INV-FILE-06 (Restricción de Doble Capa RLS):** Para que un estudiante pueda leer o descargar un archivo a través de la API de Supabase, la política RLS exige simultáneamente:
  1. `tabla_archivo.estado_visibilidad = 'VISIBLE'` (o `PROGRAMADO` con fecha vencida).
  2. `tabla_evaluacion.estado = 'VISIBLE'`.
  3. Autorización afirmativa del estudiante en el curso vía `fn_puede_estudiante_acceder_evaluacion`.

---

## 4. Diagramas de Flujo y Estados

### Máquina de Estados de Visibilidad del Archivo
```mermaid
stateDiagram-v2
    [*] --> OCULTO: Subida sin programación (Default)
    [*] --> PROGRAMADO: Subida con fecha_disponibilidad
    OCULTO --> VISIBLE: Docente publica manualmente\n[Requiere Evaluación VISIBLE]
    OCULTO --> PROGRAMADO: Se asigna fecha futura de disponibilidad
    PROGRAMADO --> VISIBLE: Reloj del sistema supera fecha_disponibilidad\no publicación manual docente
    VISIBLE --> OCULTO: Docente oculta archivo
    PROGRAMADO --> OCULTO: Docente cancela programación
    VISIBLE --> [*]: Borrado en cascada (deleteFile)
    OCULTO --> [*]: Borrado en cascada (deleteFile)
```

### Flujo de Subida Física con Respaldo Raw y Código QR
```mermaid
sequenceDiagram
    autonumber
    actor Docente
    participant Modal as UploadFileModal
    participant Service as FileService
    participant QR as QrPdfService
    participant Storage as Supabase Storage
    participant DB as tabla_archivo

    Docente->>Modal: Selecciona archivo (PDF) e indica "Inyectar QR"
    Modal->>Service: uploadPhysicalFile(file, params)
    Service->>DB: Verifica estado de la evaluación padre
    Note over Service,DB: Si evaluación es OCULTO y visibilidad es VISIBLE -> Error

    opt Si es PDF
        Service->>Storage: Sube copia limpia (_raw.pdf)
        opt Si willInjectQr = true
            Service->>QR: injectQrToPdf(rawBuffer, evalUrl, position)
            QR-->>Service: Buffer PDF con código QR estampado
        end
    end

    Service->>Storage: Sube archivo activo (storage_path)
    alt Subida Storage Exitosa
        Service->>DB: INSERT en tabla_archivo
        DB-->>Service: Registro creado con id y metadatos
        Service-->>Modal: Archivo registrado exitosamente
    else Error en Inserción BD
        Service->>Storage: REMOVE storage_path (Limpieza huérfano)
        Service-->>Modal: Lanza excepción descriptiva
    end
```

---

## Requirements

### Requirement: Subida y Almacenamiento de Archivos Físicos
El sistema DEBE (SHALL) permitir a los gestores subir documentos de cualquier formato sin restricción de tipo MIME desde su dispositivo al bucket privado de almacenamiento (hasta 50 MB), sanitizando nombres de archivo e insertando el metadato correspondiente en la base de datos.

#### Scenario: Carga física exitosa de documento
- **WHEN** un gestor envía un archivo binario válido junto a su tipo pedagógico (`DOCUMENTO`, `INSTRUMENTO` o `APOYO`)
- **THEN** se almacena en el bucket `material-evaluaciones`, se genera su registro en `tabla_archivo` con origen `SUBIDO` y se vincula a la evaluación correspondiente.

#### Scenario: Carga física de formatos arbitrarios sin restricción MIME
- **WHEN** un gestor sube un archivo de cualquier formato válido (incluyendo documentos Word, presentaciones PowerPoint, planillas Excel, código fuente, archivos de texto plano o comprimidos) de hasta 50 MB
- **THEN** el bucket `material-evaluaciones` acepta el binario sin restricciones de tipo MIME y se registra en `tabla_archivo` con su tipo MIME correspondiente.

#### Scenario: Fallo de inserción en base de datos con limpieza de huérfano
- **WHEN** el archivo binario se almacena en Storage pero ocurre un fallo en la transacción de base de datos
- **THEN** el sistema elimina inmediatamente el archivo del bucket de almacenamiento y arroja una excepción al cliente.

### Requirement: Guarda de Dependencia de Visibilidad de Archivos
El sistema DEBE (SHALL) bloquear cualquier intento de publicar un archivo como visible si la evaluación a la que pertenece se encuentra en estado oculto.

#### Scenario: Intento de subir o actualizar archivo a VISIBLE en evaluación oculta
- **WHEN** un usuario solicita asignar `estado_visibilidad = 'VISIBLE'` a un archivo cuya evaluación contenedora tiene `estado = 'OCULTO'`
- **THEN** la operación es rechazada arrojando el error `No es posible publicar un archivo como VISIBLE si la evaluación asociada se encuentra en estado OCULTO`.

---

### Requirement: Respaldo Raw y Estampado No Destructivo de Códigos QR
El sistema DEBE (SHALL) almacenar una copia intacta (`_raw.pdf`) de todo documento PDF subido para permitir su posterior reconfiguración o eliminación de estampas QR sin degradación.

#### Scenario: Re-procesamiento de código QR en PDF existente
- **WHEN** el docente solicita cambiar la posición o retirar la estampa QR mediante `reprocessPdfQr`
- **THEN** el sistema recupera el buffer limpio desde la ruta `_raw.pdf`, aplica la nueva configuración solicitada y sobreescribe la versión activa en Storage sin alterar el original limpio.

---

### Requirement: Registro de Enlaces Multimedia Externos
El sistema DEBE (SHALL) permitir la adición de enlaces a plataformas de video externas (YouTube, Vimeo) sin consumir espacio en los buckets de almacenamiento.

#### Scenario: Registro exitoso de video educativo
- **WHEN** el docente ingresa una URL de YouTube o Vimeo válida y un nombre descriptivo
- **THEN** el sistema registra la entidad en `tabla_archivo` con origen `MANUAL`, almacena la URL en `storage_path` y asigna el tipo MIME respectivo (`video/youtube` o `video/vimeo`).

---

### Requirement: Control de Disponibilidad Programada y Revelación Automática
El sistema DEBE (SHALL) retener el acceso de los estudiantes a archivos en estado `PROGRAMADO` hasta que la fecha y hora del sistema alcance la `fecha_disponibilidad`.

#### Scenario: Estudiante intenta descargar archivo con fecha futura
- **WHEN** un estudiante solicita el archivo a través del endpoint `/api/archivos/[id]` antes de alcanzada la `fecha_disponibilidad`
- **THEN** el endpoint retorna HTTP 403 con una tarjeta explicativa indicando la fecha exacta en que el material será liberado.

#### Scenario: Estudiante solicita archivo programado cuya fecha ya venció
- **WHEN** la solicitud ocurre después de que el tiempo actual ha superado `fecha_disponibilidad`
- **THEN** el sistema considera el archivo liberado y permite la previsualización o descarga normal.

---

### Requirement: Descarga Segura y Streaming Polimórfico a través de BFF
El sistema DEBE (SHALL) proveer rutas proxy intermedias que verifiquen rigurosamente las autorizaciones antes de entregar binarios almacenados en buckets privados.

#### Scenario: Descarga a través del canal de gestor docente
- **WHEN** un docente titular o ayudante autorizado solicita `/api/docente/archivos/[id]` con su token Bearer
- **THEN** el endpoint verifica su membresía en `tabla_gestor_curso` o titularidad y transmite el archivo con las cabeceras `Content-Type` y `Content-Disposition` adecuadas.

#### Scenario: Bloqueo de descarga para curso con lista blanca restrictiva
- **WHEN** un estudiante no matriculado en la lista de acceso del curso intenta descargar el archivo mediante `/api/archivos/[id]`
- **THEN** el endpoint intercepta la solicitud y responde con HTTP 403 `Acceso Restringido`.

---

### Requirement: Despacho de Notificaciones por Tipo de Material
El sistema DEBE (SHALL) notificar automáticamente a los estudiantes suscritos cuando un material es liberado, distinguiendo la categoría pedagógica del documento.

#### Scenario: Publicación de instrumento o pauta de corrección
- **WHEN** un archivo de tipo `INSTRUMENTO` cambia su estado de visibilidad a `VISIBLE`
- **THEN** se despacha el evento `PAUTA_PUBLICADA` hacia el centro de notificaciones y Web Push.

#### Scenario: Publicación de material de estudio regular
- **WHEN** un archivo de tipo `DOCUMENTO` o `APOYO` se publica a `VISIBLE`
- **THEN** se despacha el evento `MATERIAL_PUBLICADO`.

---

### Requirement: Visualización In-App Multi-Formato
El sistema DEBE (SHALL) proveer un visor interactivo integrado a pantalla completa (overlay) para reproducir y examinar documentos PDF, imágenes, videos locales, audios y recursos externos sin abandonar la interfaz ni abrir pestañas externas descontextualizadas.

#### Scenario: Visualización interactiva de documento PDF
- **WHEN** el estudiante o docente pulsa la acción de ver en un archivo con tipo MIME `application/pdf`
- **THEN** el sistema abre el visor in-app y renderiza el documento mediante canvas de alta resolución con controles de zoom (+/-), ajuste de ancho y desplazamiento vertical de páginas

#### Scenario: Visualización de imágenes
- **WHEN** el usuario pulsa ver en un archivo con formato de imagen (PNG, JPG, WebP o SVG)
- **THEN** el sistema presenta la imagen centrada sobre una superficie de contraste con soporte de escala adaptativa

#### Scenario: Reproducción de video local y control en línea
- **WHEN** el usuario pulsa ver en un archivo de video local (MP4 o WebM)
- **THEN** el sistema inicializa un reproductor HTML5 con controles integrados y atributo `playsinline` activo para evitar la captura forzada a pantalla completa del sistema operativo móvil

#### Scenario: Reproducción de enlaces multimedia externos
- **WHEN** el usuario pulsa ver en un recurso registrado como enlace externo a YouTube o Vimeo
- **THEN** el sistema renderiza un marco embebido seguro (`iframe`) con origen `youtube-nocookie.com` o el reproductor oficial de Vimeo dentro del visor sin redirigir a aplicaciones externas

#### Scenario: Reproducción de archivos de audio
- **WHEN** el usuario pulsa ver en un archivo de audio (MP3, WAV u OGG)
- **THEN** el sistema despliega un reproductor con barra de progreso, tiempo transcurrido y metadatos del recurso

#### Scenario: Descarga de respaldo para formatos binarios no visualizables
- **WHEN** el archivo posee un formato no soportado directamente para renderizado en navegador
- **THEN** el sistema muestra una tarjeta descriptiva con metadatos y un botón de acción para descargar el archivo directamente

### Requirement: Preservación de Navegación y Sesión PWA en Visualización
El sistema DEBE (SHALL) sincronizar la apertura del visor in-app con la History API del navegador mediante estados históricos (`popstate`), garantizando que la acción de retroceso del dispositivo cierre el visor suavemente sin abandonar la evaluación ni la PWA instalada.

#### Scenario: Retroceso mediante botón físico o gesto del celular
- **WHEN** el estudiante visualiza un archivo dentro del visor in-app en un dispositivo móvil y presiona el botón físico o gesto de "Atrás"
- **THEN** el sistema intercepta el evento `popstate`, cierra el visor inmediatamente y mantiene visible la evaluación `/e/[id]` con su estado intacto

#### Scenario: Cierre manual mediante botón de volver o escape
- **WHEN** el usuario pulsa el botón "Volver a la evaluación", el botón de cierre o presiona la tecla Escape
- **THEN** el sistema sincroniza el historial del navegador reversando el estado añadido y cierra el visor in-app

#### Scenario: Bloqueo de desplazamiento de fondo mientras el visor está activo
- **WHEN** el visor in-app se encuentra abierto
- **THEN** el sistema bloquea el desplazamiento del cuerpo de la página evitando desplazamientos accidentales de la vista inferior

### Requirement: Archivos Destacados y Unicidad de Materiales Oficiales
El sistema DEBE (SHALL) permitir a los gestores marcar exactamente un archivo de tipo `DOCUMENTO` y un archivo de tipo `INSTRUMENTO` como destacados (`es_destacado = true`) por evaluación, garantizando la unicidad a nivel de persistencia.

#### Scenario: Asignación de Documento Oficial Destacado
- **WHEN** un docente marca un archivo de tipo `DOCUMENTO` como destacado en una evaluación que ya contaba con otro documento destacado
- **THEN** el sistema actualiza la designación convirtiendo al nuevo archivo en el destacado oficial y removiendo la marca de destacado del anterior.

#### Scenario: Asignación de Instrumento Oficial Destacado
- **WHEN** un docente marca un archivo de tipo `INSTRUMENTO` (rúbrica o pauta) como destacado
- **THEN** el sistema registra `es_destacado = true` para dicho instrumento asegurando que no coexista otro instrumento destacado en la misma evaluación.

#### Scenario: Deselección de archivo destacado
- **WHEN** un docente remueve la condición de destacado de un archivo
- **THEN** el sistema actualiza `es_destacado = false`, quedando la posición oficial de dicho tipo vacante hasta una nueva designación.

### Requirement: Hero Cards Pedagógicas en Vista Estudiantil
El sistema DEBE (SHALL) organizar la vista pública del repositorio de evaluación `/e/[id]` priorizando los dos materiales oficiales destacados en tarjetas Hero superiores antes del listado de materiales complementarios.

#### Scenario: Visualización jerárquica de materiales oficiales y de apoyo
- **WHEN** un estudiante ingresa al repositorio `/e/[id]` de una evaluación visible
- **THEN** el sistema despliega en primer orden dos Hero Cards destacadas para el Documento Oficial y el Instrumento Oficial, ubicando los archivos complementarios y de apoyo en una sección inferior separada.

### Requirement: Ergonomía y Visualización en Tabla de Archivos Académicos
El sistema DEBE (SHALL) optimizar el espacio visual de la tabla de archivos mediante un diseño de dos filas (nombre y badges), reservando ancho prioritario para el nombre, limitando los botones de acción a edición de plantilla y configuración, y proveyendo paginación interactiva en el pie de tabla.

#### Scenario: Presentación de nombre y badges en dos filas
- **WHEN** se renderiza un archivo con múltiples atributos (tipo, origen, QR inyectado o condición destacada)
- **THEN** el sistema muestra el ícono y nombre del archivo en la fila superior con soporte para dos líneas de texto (`line-clamp-2 break-words`) y los badges informativos en la fila inferior con flujo flexible (`flex-wrap`), evitando solapamientos o truncamientos prematuros del nombre.

#### Scenario: Paginación interactiva en pie de tabla de archivos
- **WHEN** la evaluación contiene más de 10 archivos registrados o filtrados
- **THEN** la tabla segmenta las filas a 10 archivos por página y habilita los controles de navegación anterior/siguiente en `TableFooter`, actualizando los registros visibles sin generar saltos de scroll.

#### Scenario: Acceso a gestión secundaria desde el modal de configuración
- **WHEN** el docente pulsa el botón de configuración de un archivo
- **THEN** el modal de configuración ofrece controles integrados para alternar la condición de material oficial destacado, descargar directamente el archivo original y ejecutar la eliminación segura mediante diálogo de confirmación.

### Requirement: Carga Rápida desde Estado Vacío de Archivos
La tabla de archivos y recursos de evaluación DEBE (SHALL) ofrecer una llamada a la acción interactiva en su mensaje de estado vacío que permita a los gestores abrir directamente el modal de subida de material.

#### Scenario: Disparo de subida desde mensaje de tabla vacía
- **WHEN** un docente o gestor accede a la pestaña de archivos de una evaluación sin recursos registrados
- **THEN** el componente de estado vacío incluye un enlace o botón interactivo resaltado que al ser pulsado abre el modal de subida o nuevo archivo.

## 6. Hallazgos de Auditoría y Deuda Técnica (Audit Log)

- [ ] **DEBT-FILE-01 (Validación Temprana de Tamaño de Archivo):** Aunque Supabase Storage impone un límite de 50 MB, la interfaz de usuario en `UploadFileModal.tsx` debe validar tempranamente `file.size <= 52428800` antes de iniciar la lectura del buffer en memoria para prevenir congelamientos en dispositivos con poca RAM.
- [ ] **DEBT-FILE-02 (Políticas RLS en Mutaciones de tabla_archivo):** En [`rls_policies.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/rls_policies.sql), las sentencias `INSERT`, `UPDATE` y `DELETE` sobre `tabla_archivo` tienen políticas permisivas `WITH CHECK (true)`. A nivel de base de datos se debe exigir la función `fn_puede_gestionar_evaluacion(ref_evaluacion, auth.uid())` para blindar inserciones directas vía PostgREST.
- [ ] **DEBT-FILE-03 (Verificación de Magic Bytes):** Actualmente el tipo MIME se deduce a partir de `file.type` del cliente o la extensión del archivo. Para mayor seguridad ante ataques de inyección binaria, se sugiere validar los *magic bytes* del archivo en el servidor Astro antes de subirlo al bucket.

---

## 7. Mapeo de Código Fuente (Code Map)

- **Lógica de Servicio y Orquestación:**
  - [`frontend/src/services/academic/FileService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/academic/FileService.ts): Subida física, copia raw, estampado de QR, enlaces externos, guarda de dependencias y borrado coordinado.
  - [`frontend/src/services/documents/QrPdfService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/documents/QrPdfService.ts): Motor de renderizado e inyección de sellos QR en documentos PDF.
- **Componentes de Interfaz de Archivos:**
  - [`frontend/src/components/archivos/UploadFileModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/archivos/UploadFileModal.tsx): Modal de carga de archivos con soporte para estampado QR y programación horaria.
  - [`frontend/src/components/archivos/FilesTable.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/archivos/FilesTable.tsx): Grilla docente de gestión de archivos con acciones de visibilidad, re-procesamiento y eliminación.
  - [`frontend/src/components/archivos/FileSettingsModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/archivos/FileSettingsModal.tsx): Configuración de disponibilidad y cambio de posición de códigos QR.
  - [`frontend/src/components/archivos/EvaluationVisibilityPromptModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/archivos/EvaluationVisibilityPromptModal.tsx): Diálogo de advertencia y coordinación cuando se intenta publicar un archivo en evaluación oculta.
- **Rutas y Endpoints Proxy (BFF):**
  - [`frontend/src/pages/api/archivos/[id].ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/api/archivos/[id].ts): Endpoint público y de estudiantes con control estricto de visibilidad, restricciones de curso y streaming binario.
  - [`frontend/src/pages/api/docente/archivos/[id].ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/api/docente/archivos/[id].ts): Endpoint autenticado para previsualización docente sin restricciones de disponibilidad temporal.
- **Base de Datos y Almacenamiento:**
  - [`backend/dev/schema.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/schema.sql): `tabla_archivo`, enums `tipo_documento_academico`, `origen_documento`, `estado_visibilidad_archivo`.
  - [`backend/dev/storage-bucket.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/storage-bucket.sql): Definición del bucket privado `material-evaluaciones` y políticas RLS sobre `storage.objects`.
  - [`backend/dev/rls_policies.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/rls_policies.sql): Políticas de lectura condicional para estudiantes y docentes.
