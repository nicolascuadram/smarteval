# Diseño Técnico: Remediación de Archivos, Plantillas y Notificaciones

## 1. Diagramas de Flujo

### 1.1 Rollback Dual `[storagePath, rawStoragePath]` en `FileService` y `TemplateService` (`BUG-05`)

Tanto `FileService.uploadPhysicalFile` como `TemplateService.saveTemplateDocument` (en sus ramas `INSERT` y `UPDATE`) suben primero la copia limpia `_raw.pdf` y luego el binario activo. Si falla la subida del binario activo o falla la operación en `tabla_archivo`, ambos paths deben eliminarse de `material-evaluaciones` para evitar binarios huérfanos.

```mermaid
sequenceDiagram
    autonumber
    participant Caller as Modal / Editor
    participant Svc as FileService / TemplateService
    participant Storage as Supabase Storage (material-evaluaciones)
    participant DB as PostgreSQL (tabla_archivo)

    Caller->>Svc: uploadPhysicalFile() / saveTemplateDocument()
    opt Es PDF o Plantilla
        Svc->>Storage: upload(rawStoragePath, rawBuffer)
        Storage-->>Svc: OK (rawStoragePath creado)
    end

    Svc->>Storage: upload(storagePath, activeBuffer)
    alt Falla upload(storagePath)
        opt rawStoragePath fue subido
            Svc->>Storage: remove([rawStoragePath])
        end
        Svc-->>Caller: Error descriptivo
    else Upload activo OK
        Svc->>DB: INSERT o UPDATE tabla_archivo
        alt Falla INSERT o UPDATE en BD
            Svc->>Storage: remove([storagePath, rawStoragePath].filter(Boolean))
            Svc-->>Caller: Error descriptivo
        else BD OK
            Svc-->>Caller: Retorna Archivo
        end
    end
```

### 1.2 Validación Temprana de Tamaño (50 MB), Fecha Futura y URL HTTP(S) (`UX-04.1`, `UX-04.2`)

```mermaid
flowchart TD
    Start["Usuario interactúa con UploadFileModal / FileMetadataForm"] --> Tab{"¿Pestaña?"}

    Tab -- "Archivo físico" --> SizeCheck{"file.size <= 52428800 (50 MB)?"}
    SizeCheck -- "No" --> RejectSize["Limpiar input, mostrar feedback.error\n(Sin leer arrayBuffer)"]
    SizeCheck -- "Sí" --> VisCheck

    Tab -- "Enlace externo" --> UrlCheck{"¿URL HTTP(S) válida\nnew URL(url)?"}
    UrlCheck -- "No" --> RejectUrl["Rechazar con error de URL válida"]
    UrlCheck -- "Sí" --> VisCheck

    VisCheck{"estado_visibilidad === 'PROGRAMADO'?"}
    VisCheck -- "No" --> Persist["Ejecutar FileService"]
    VisCheck -- "Sí" --> DateCheck{"fecha_disponibilidad > Date.now()?"}
    DateCheck -- "No (Bloqueado por min en input + check en FileService)" --> RejectDate["Rechazar con error de fecha futura"]
    DateCheck -- "Sí" --> Persist
```

---

## 2. Contratos de Datos e Interfaces (TypeScript)

### 2.1 `DatosEstudiantePayload` en `frontend/src/core/types/template.types.ts` (`TECH-01`)

Se elimina el campo muerto `mostrar_firma: boolean` y se preserva intacto `mostrar_firma_evaluador: boolean` en `TablaListaCotejoPayload`:

```typescript
export interface DatosEstudiantePayload {
    mostrar_seccion: boolean;
    mostrar_nombre: boolean;
    mostrar_rut: boolean;
    mostrar_matricula?: boolean;
    mostrar_numero_copia: boolean;
    texto_nombre_placeholder: string;
    etiqueta_seccion: string;
}

export interface TablaListaCotejoPayload {
    items: ItemCotejo[];
    mostrar_puntajes: boolean;
    mostrar_observaciones: boolean;
    mostrar_firma_evaluador: boolean; // PRESERVADO (en uso activo)
}
```

### 2.2 `TemplateHeaderProps` en `frontend/src/components/plantillas/components/TemplateHeader.tsx` (`UX-05`)

Se eliminan las props sin uso `isEvaluationDoc` y `onGenerateInstrument`:

```typescript
interface TemplateHeaderProps {
    titulo: string;
    courseName?: string;
    viewMode: 'EDITOR' | 'SPLIT' | 'PREVIEW';
    isDirty: boolean;
    isInitialSaving: boolean;
    saving: boolean;
    estadoVisibilidad: EstadoVisibilidadArchivo;
    onEstadoVisibilidadChange: (val: EstadoVisibilidadArchivo) => void;
    onNavigateBack: () => void;
    onTituloChange: (val: string) => void;
    onViewModeChange: (mode: 'EDITOR' | 'SPLIT' | 'PREVIEW') => void;
    onDownload: () => void;
    onSave: () => void;
}
```

### 2.3 `NotificationEventType` en `frontend/src/core/types/database.types.ts` (`TECH-01`)

Se eliminan los 4 eventos muertos (`FECHA_LIMITE_ACTUALIZADA`, `RECORDATORIO_24H`, `RECORDATORIO_1H`, `FEEDBACK_LISTO`) y la interfaz muerta `EvaluationPedagogicalHealth`:

```typescript
export type NotificationEventType =
    | 'MATERIAL_PUBLICADO'
    | 'PAUTA_PUBLICADA'
    | 'EVALUACION_INICIADA'
    | 'AVISO_DOCENTE'
    | 'IA_GENERACION_COMPLETA'
    | 'IA_GENERACION_ERROR'
    | 'GESTOR_ASIGNADO';
```

### 2.4 Resolución de `url_destino` en `/api/push/diagnostico.ts` (`BUG-05`)

En `POST /api/push/diagnostico`, si `body.url_destino` no es provisto, se resuelve consultando el `rol` del usuario destinatario en `tabla_usuario` (o el rol de sesión cuando `targetUserId === user.id`):
- `'DOCENTE'` o `'ADMIN'` → `'/docente/notificaciones'`
- `'ESTUDIANTE'` (o fallback) → `'/estudiante/notificaciones'`

### 2.5 Regla de Visibilidad de Descarga Original en `FileSettingsModal.tsx` (`UX-04.2`)

En `frontend/src/components/archivos/FileSettingsModal.tsx`:
- Se oculta el botón **"Descargar Original"** únicamente cuando `file.origen === 'MANUAL'` (enlaces externos sin binario físico).
- Todos los archivos subidos físicamente (`origen !== 'MANUAL'`, incluyendo videos MP4/WebM) muestran el botón de descarga.

---

## 3. Análisis de Impacto en Esquema BD y Políticas RLS

- **Impacto en Esquema SQL (`backend/dev/schema.sql`):** **Nulo.** No se agregan, modifican ni eliminan tablas, columnas, enums ni funciones RPC. La eliminación de la consulta a `tabla_curso_estudiante` en `NotificationDispatcherService.ts` remueve una referencia a una tabla que nunca existió en `schema.sql`.
- **Impacto en Políticas RLS (`backend/dev/rls_policies.sql`):** **Nulo.** El rollback en Storage opera bajo las mismas políticas vigentes para el gestor autenticado en `material-evaluaciones`; el endurecimiento de RLS de `tabla_archivo` y `storage.objects` se gestiona de forma independiente en `remediate-security-hardening`.
