# Diseño Técnico: Visibilidad No Destructiva y Edición Segura de Metadatos

## 1. Diagrama de Flujo y Estados

```mermaid
flowchart TD
    User["Docente edita archivo en evaluación OCULTO"] --> Action{"¿Qué operación realiza?"}
    
    Action -- "Edita metadatos (nombre, tipo, QR, destacado)" --> Meta["FileService.updateFileMetadata()"]
    Meta --> UpdateDB1["UPDATE tabla_archivo SET nombre/tipo/qr (sin estado_visibilidad)"]
    UpdateDB1 --> RLS1{"RLS UPDATE: fn_puede_gestionar_evaluacion?"}
    RLS1 -- "Sí" --> Trg1{"trg_validar_visibilidad_archivo: ¿OLD != NEW y NEW='VISIBLE'?"}
    Trg1 -- "No (visibilidad sin cambios)" --> OK["UPDATE exitoso, conserva VISIBLE"]
    
    Action -- "Cambia visibilidad a VISIBLE" --> Vis["FileService.updateFileVisibility()"]
    Vis --> CheckEval{"¿Evaluación en OCULTO?"}
    CheckEval -- "Sí en UI" --> ModalPrompt["EvaluationVisibilityPromptModal"]
    CheckEval -- "Bypass directo a BD" --> Trg2{"trg_validar_visibilidad_archivo: ¿OLD != NEW y NEW='VISIBLE'?"}
    Trg2 -- "Sí y eval=OCULTO" --> Err["RAISE EXCEPTION (Bloqueado)"]
```

## 2. Contratos de Datos e Interfaces

### Contratos TypeScript (`frontend/src/types/database.types.ts` y `FileService.ts`)

```typescript
export interface UpdateFileMetadataDTO {
    nombre?: string;
    tipo_documento?: TipoDocumentoAcademico;
    qr_inyectado?: boolean;
    es_destacado?: boolean;
    es_contexto_ia?: boolean;
    estado_indexacion?: EstadoIndexacion;
}

export interface UpdateFileVisibilityDTO {
    estado_visibilidad: EstadoVisibilidadArchivo;
    fecha_disponibilidad?: string | null;
}
```

#### Métodos en `FileService.ts`
- `FileService.updateFileMetadata(fileId: string, dto: UpdateFileMetadataDTO): Promise<Archivo>`
  - Construye un payload `updates` que **excluye explícitamente** `estado_visibilidad` y `fecha_disponibilidad`.
  - Ejecuta `.update(updates).eq('id', fileId)` sin disparar notificaciones de publicación ni validar transición de visibilidad.
- `FileService.updateFileVisibility(fileId: string, dto: UpdateFileVisibilityDTO): Promise<Archivo>`
  - Valida `validateScheduledDate` si `dto.estado_visibilidad === 'PROGRAMADO'`.
  - Verifica que la evaluación padre no esté en `OCULTO` cuando `dto.estado_visibilidad === 'VISIBLE'`.
  - Purga `fecha_disponibilidad = null` si `dto.estado_visibilidad` es `'OCULTO'` o `'VISIBLE'` (y `fecha_disponibilidad === undefined`).
  - Despacha notificación (`PAUTA_PUBLICADA` / `MATERIAL_PUBLICADO`) si transiciona a `VISIBLE` y `!data.es_contexto_ia`.
- `FileService.updateFile(fileId: string, dto: UpdateFileDTO): Promise<Archivo>`
  - Se mantiene como fachada compatible o delega internamente según las propiedades presentes en `dto`, mientras `reprocessPdfQr` invoca directamente `updateFileMetadata(file.id, { qr_inyectado: injectQr })`.
- `FileSettingsModal.tsx`:
  - Compara si `visibilidad` o `scheduledDate` cambiaron respecto al estado inicial del `file`.
  - Ejecuta `FileService.updateFileMetadata(...)` para los metadatos (`nombre`, `tipo_documento`, `qr_inyectado`) y solo invoca `FileService.updateFileVisibility(...)` cuando hubo cambio efectivo en visibilidad o fecha programada.

#### Props de UI (`FileRowItem.tsx` y `FilesTable.tsx`)
- `FileRowItemProps` incorpora `evaluationEstado?: EstadoEvaluacion`.
- Cuando `evaluationEstado === 'OCULTO'` y `estado === 'Visible'`:
  - Renderiza badge-botón con clases `bg-warning-bg text-warning border-warning-border`, `AlertCircleIcon` (`size={12}`) y texto `Visible`, además de `title` y `aria-label` descriptivos.
- Cuando `evaluationEstado === 'OCULTO'` y `estado === 'Programado'`:
  - Renderiza tooltip accesible (`title` / `aria-label`) indicando que el archivo está programado pero retenido mientras la evaluación esté oculta.
- `FilesTable.tsx`:
  - Calcula `hasVisibleFilesOnHiddenEval = evaluation?.estado === 'OCULTO' && files.some((f) => f.estado_visibilidad === 'VISIBLE')`.
  - Si es verdadero, muestra una franja contextual compacta (`bg-warning-bg border border-warning-border rounded-xl`) con mensaje informativo y botón `"Publicar evaluación"` conectado a `handleToggleEvaluationVisibility`.

### Contratos SQL (`backend/dev/migrations/026_allow_metadata_edit_on_hidden_eval.sql`)

```sql
CREATE OR REPLACE FUNCTION public.fn_validar_visibilidad_archivo()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_eval_estado public.estado_evaluacion;
BEGIN
    IF (TG_OP = 'INSERT' AND NEW.estado_visibilidad = 'VISIBLE'::public.estado_visibilidad_archivo)
       OR (TG_OP = 'UPDATE' AND OLD.estado_visibilidad IS DISTINCT FROM NEW.estado_visibilidad
           AND NEW.estado_visibilidad = 'VISIBLE'::public.estado_visibilidad_archivo) THEN
        SELECT estado INTO v_eval_estado
        FROM public.tabla_evaluacion
        WHERE id = NEW.ref_evaluacion;

        IF v_eval_estado = 'OCULTO'::public.estado_evaluacion THEN
            RAISE EXCEPTION 'No es posible publicar un archivo como VISIBLE mientras la evaluación asociada esté OCULTO.';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_visibilidad_archivo ON public.tabla_archivo;
CREATE TRIGGER trg_validar_visibilidad_archivo
    BEFORE INSERT OR UPDATE ON public.tabla_archivo
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_validar_visibilidad_archivo();
```

## 3. Análisis de Impacto en RLS y Esquema de Base de Datos

- **Por qué RLS `WITH CHECK` es insuficiente para `UPDATE` parciales:** En PostgreSQL, la cláusula `WITH CHECK` de una política `FOR UPDATE` solo tiene acceso al estado `NEW` de la fila, sin poder compararlo con `OLD`. Por ello, exigir `estado_visibilidad != 'VISIBLE'` en `WITH CHECK` bloquea cualquier `UPDATE` de metadatos en una fila que ya era `VISIBLE` bajo una evaluación `OCULTO`.
- **Solución híbrida RLS + Trigger `BEFORE INSERT OR UPDATE`:**
  - La política `"Permitir actualizar archivos"` en `backend/dev/rls_policies.sql` valida en `USING` y `WITH CHECK` exclusivamente la autorización de dominio: `public.fn_puede_gestionar_evaluacion(ref_evaluacion, (SELECT auth.uid())) OR public.fn_es_admin((SELECT auth.uid())) OR CURRENT_USER = 'service_role'`.
  - La regla de integridad de negocio (`INV-FILE-01`) se aplica de forma exacta en `trg_validar_visibilidad_archivo` comparando `OLD.estado_visibilidad IS DISTINCT FROM NEW.estado_visibilidad`.
  - La función `fn_validar_visibilidad_archivo()` usa `SECURITY DEFINER SET search_path = public, pg_temp` siguiendo el estándar de endurecimiento `SEC-05` para consultar `tabla_evaluacion` de manera segura sin riesgo de *search_path hijacking*.
- **Sincronización obligatoria:** La migración `026_allow_metadata_edit_on_hidden_eval.sql` debe replicarse íntegramente en `backend/dev/schema.sql` (función y trigger) y `backend/dev/rls_policies.sql` (política `"Permitir actualizar archivos"`).
