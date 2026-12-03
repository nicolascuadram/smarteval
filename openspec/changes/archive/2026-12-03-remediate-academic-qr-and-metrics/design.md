# Diseño Técnico: `remediate-academic-qr-and-metrics`

## 1. Impacto en Base de Datos y Políticas RLS

> [!NOTE]
> **Sin impacto en esquema SQL ni políticas RLS.**
> Todos los cambios de esta intervención operan exclusivamente en la capa de aplicación Frontend/BFF (`frontend/src/**`). Las tablas `tabla_acceso`, `tabla_control_acceso`, `tabla_gestor_curso`, `tabla_evaluacion` y `tabla_archivo`, así como las funciones RPC (`fn_es_curso_publico`, `fn_puede_estudiante_acceder_curso`, `fn_puede_gestionar_evaluacion`), ya soportan los flujos requeridos sin necesidad de migraciones ni cambios en `backend/dev/schema.sql` o `backend/dev/rls_policies.sql`.

---

## 2. Diagramas de Flujo (Mermaid)

### 2.1 Flujo de Trazabilidad QR (`?src=qr`) vs `DIRECT_LINK` y Guarda `OCULTO`

```mermaid
flowchart TD
    Source["Origen del enlace"] --> IsQrSource{"¿Proviene de QR generado/estampado?\n(EvaluationQrModal, UploadFileModal,\nFileSettingsModal, plantilla/index.astro)"}
    IsQrSource -- "Sí" --> UrlQr["URL destino: /e/[id]?src=qr"]
    IsQrSource -- "No (Copiar enlace / Ingreso manual)" --> UrlDirect["URL destino: /e/[id]"]

    UrlQr --> Guard["EvaluationAccessGuard (/e/[id])"]
    UrlDirect --> Guard

    Guard --> CheckEvalState{"¿evaluacion.estado === 'VISIBLE'?"}
    CheckEvalState -- "No (OCULTO)" --> BlockHidden["Mostrar 'Evaluación aún no disponible'\nOmitir StudentService.recordAccess()"]
    CheckEvalState -- "Sí (VISIBLE)" --> CheckCourse{"¿Curso público o usuario autorizado?"}
    CheckCourse -- "No" --> BlockAccess["Solicitar login o mostrar 'Acceso No Autorizado'\nOmitir recordAccess()"]
    CheckCourse -- "Sí" --> DetectSrc{"¿URL contiene ?src=qr?"}
    DetectSrc -- "Sí" --> RecordQr["recordAccess(tipo_acceso = 'QR_SCAN')"]
    DetectSrc -- "No" --> RecordDirect["recordAccess(tipo_acceso = 'DIRECT_LINK')"]
```

### 2.2 Flujo de Acceso para Titular, Gestor (`tabla_gestor_curso`) y `ADMIN` en Cursos Restringidos

```mermaid
flowchart TD
    Req["Usuario accede a /c/[id] o /e/[id]"] --> IsPublic{"¿fn_es_curso_publico(curso_id)?"}
    IsPublic -- "Sí" --> GrantPublic["Permitir acceso (público)"]
    IsPublic -- "No (Restringido)" --> HasSession{"¿Usuario autenticado?"}
    HasSession -- "No" --> RedirectAuth["Redirigir / Solicitar Login (/auth?redirect=...)"]
    HasSession -- "Sí" --> CheckRoleOrWhitelist{"¿Es ADMIN, docente titular,\ngestor en tabla_gestor_curso,\no correo en tabla_control_acceso?"}
    CheckRoleOrWhitelist -- "Sí" --> GrantRestricted["Conceder acceso al curso / evaluación"]
    CheckRoleOrWhitelist -- "No" --> DenyRestricted["Mostrar pantalla 'Acceso No Autorizado'"]
```

---

## 3. Contratos de Datos TypeScript Actualizados

### 3.1 Métricas: Inclusión de `manuales` en `OrigenDocumentosStats`
En `frontend/src/services/metrics/MetricsService.ts`, `frontend/src/pages/api/docente/metricas.ts` y `frontend/src/pages/api/admin/metricas.ts`:

```typescript
export interface OrigenDocumentosStats {
    ia: number;
    plantilla: number;
    subido: number;
    manuales: number; // Conteo de archivos con origen === 'MANUAL' (enlaces externos)
    porcentajeIA: number;
    porcentajePlantilla: number;
    porcentajeSubido: number;
    porcentajeManuales: number;
}
```

- **Regla de cálculo:** Los cuatro porcentajes (`porcentajeIA`, `porcentajePlantilla`, `porcentajeSubido`, `porcentajeManuales`) se calculan sobre `totalMateriales = materiales.length` (o `0` cuando `totalMateriales === 0`).
- **UI (`DocenteMetricsView.tsx` y `AdminMetricsView.tsx`):** Renderizar barra segmentada y tarjeta/leyenda para la 4ta categoría `"Enlaces externos"` (`manuales` / `porcentajeManuales%`). En `AdminMetricsView.tsx`, mantener el subtítulo `"Instrumentos creados"` para `kpis.totalEvaluaciones` (todas las evaluaciones creadas).

### 3.2 Validación Estricta de Nómina Estudiantil (`UX-04.3`)
En `frontend/src/services/academic/StudentAccessService.ts` (`addAuthorizedEmails`) y `frontend/src/components/estudiantes/AddStudentsModal.tsx`:

```typescript
// Expresión regular estricta compartida entre importación CSV y alta manual
const STUDENT_UTALCA_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@alumnos\.utalca\.cl$/i;
```

- Todo correo ingresado manualmente que no cumpla `STUDENT_UTALCA_EMAIL_REGEX` es rechazado y reportado en `BatchAddResult.errors` sin insertarse en `tabla_control_acceso`.

### 3.3 Limpieza de Contratos Muertos (`TECH-01`)
- **`frontend/src/core/types/database.types.ts`:** Eliminar `export interface EvaluationPedagogicalHealth` (sin consumidores en vistas ni servicios).
- **`frontend/src/services/academic/EvaluationService.ts`:** Eliminar método privado `private static generateSlug(title: string): string` (el campo `slug_url` se genera exclusivamente con `crypto.randomUUID()`).

### 3.4 Alineación de Controles UX (`UX-05`)
- **`frontend/src/components/escaner/QrScanner.tsx`:** Condicionar el renderizado (o estado `disabled` + ocultamiento) del botón Flash al estado `isTorchSupported`.
- **`frontend/src/core/utils/auth-helpers.ts`:** Alinear `isAuthorizedForPath('/', rol)` con la redirección universal definida en `INV-AUTH-06`.
- **`frontend/src/components/metricas/DocenteMetricsView.tsx`:** Cuando `metrics.kpis.totalCursos === 0`, desplegar bloque de onboarding guiado con enlace directo a `/docente` para crear el primer curso y evaluaciones.
