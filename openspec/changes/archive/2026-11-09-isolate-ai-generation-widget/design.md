# Design: Aislamiento Contextual, Notificaciones Autónomas y Persistencia Multisesión del Widget de Generación IA

## Context
Ver `proposal.md` para la motivación y problemática identificada.
El componente `AiGenerationWidget` está montado en `Layout.astro` con la directiva `transition:persist="smarteval-ai-widget"`, permitiendo su permanencia durante la navegación por cliente (`ClientRouter`). Sin embargo, se identificaron tres problemas arquitectónicos:
1. El widget no discriminaba la ruta activa del navegador ni el rol del usuario autenticado en `$userProfile`, y los trabajos almacenados carecían de asociación por `userId`.
2. El registro de notificaciones (`IA_GENERACION_COMPLETA` / `IA_GENERACION_ERROR`) dependía de un callback en el cliente que invocaba `/api/notificaciones/dispatch`. Cuando el docente cerraba sesión, cerraba la pestaña o perdía conexión, la conexión SSE se interrumpía y el endpoint BFF rechazaba la petición con `401 Unauthorized`.
3. Al cerrar sesión, la llamada a `clearAiGenerations()` eliminaba destructivamente la clave `smarteval_ai_generations_v1` de `localStorage`. Cuando el docente volvía a iniciar sesión, el widget no se mostraba con sus trabajos completados ni permitía acceder al editor de plantillas.

## Goals / Non-Goals

**Goals:**
- Asegurar que `AiGenerationWidget` sea visible exclusivamente cuando:
  1. La ruta activa del navegador comience con `/docente` (rutas académicas de docentes).
  2. El usuario en sesión esté autenticado con el rol `DOCENTE`.
  3. Los trabajos mostrados pertenezcan explícitamente al `userId` del docente en sesión.
- Desacoplar la emisión de notificaciones de la sesión del navegador: el microservicio de IA (`ai-service`) debe registrar directamente en `tabla_notificacion` utilizando la Service Role Key al completar o fallar un trabajo.
- Preservar los trabajos en `localStorage` al cerrar sesión, desvinculando únicamente el estado en memoria reactiva de la interfaz mediante `resetActiveGenerationsMemory()`.
- Rehidratar los trabajos del docente al iniciar sesión (`hydrateUserAiGenerations(userId)`) y sincronizar de inmediato los trabajos pendientes con `/api/generate/status?job_id=...` para reflejar el estado completado y los enlaces al editor.

**Non-Goals:**
- No se altera la estructura de tablas de la base de datos Supabase ni las políticas RLS existentes (se utiliza la clave Service Role ya disponible en `ai-service`).
- No se traslada el widget fuera de `Layout.astro`, preservando el patrón de persistencia visual sin parpadeos durante la navegación interna del docente.

## Decisions

### 1. Control de Visibilidad en el Componente React vs. Mover a Layouts Específicos
- **Decisión:** Mantener `<AiGenerationWidget client:idle transition:persist="smarteval-ai-widget" />` en `Layout.astro`, pero condicionar internamente el renderizado en `AiGenerationWidget.tsx` evaluando la ruta activa (`window.location.pathname.startsWith('/docente')`) y el rol del usuario en `$userProfile`.
- **Justificación:** Si se moviese el widget a `DocenteLayout.astro`, al navegar a páginas con pantalla completa (como el editor de plantillas) o cambiar de contexto, la instancia se destruiría y recrearía, interrumpiendo las animaciones y reanudaciones de SSE. El control interno en React es declarativo y previene cualquier fuga visual hacia vistas no docentes.

### 2. Aislamiento por Identidad en `AiGenerationJob`
- **Decisión:** Incorporar la propiedad `userId: string` en la interfaz `AiGenerationJob`.
- **Implementación:** Al momento de lanzar una generación en `AiGenerationManager.launchEvaluation` o `AiGenerationManager.launchInstrument`, se resuelve el `user.id` del docente autenticado y se registra en el trabajo. En `AiGenerationWidget`, se aplica el filtro: `jobs.filter(j => !j.userId || j.userId === user?.id)`.

### 3. Emisión Autónoma de Notificaciones en Backend (`ai-service`)
- **Decisión:** El microservicio `ai-service` (`template_persistence_service.py`), inmediatamente después de insertar el registro en `tabla_archivo`, insertará una fila en `tabla_notificacion` utilizando el cliente Supabase con Service Role Key.
- **Detalle de Inserción:**
  - `ref_usuario`: `ref_gestor` (obtenido de los parámetros de generación o resuelto desde `tabla_evaluacion`).
  - `ref_evaluacion`: `eval_id`.
  - `ref_curso`: `ref_curso` (obtenido de `tabla_evaluacion`).
  - `ref_emisor`: `ref_gestor`.
  - `tipo_evento`: `'IA_GENERACION_COMPLETA'`.
  - `titulo`: f"Generación completada: {titulo_documento}".
  - `mensaje`: f'El asistente IA finalizó la estructuración de "{titulo_documento}". Haz clic para abrirlo en el editor.'.
  - `url_destino`: f"/plantilla?archivoId={saved_record['id']}".
  - `metadata`: `{"archivo_id": str(saved_record["id"]), "nombre_archivo": final_name, "tipo_documento": tipo_documento, "origen": "IA"}`.
  - `leido`: `False`.
- **Manejo de Errores:** En `ai-service/api/v1/generate.py`, ante un fallo fatal en el proceso asíncrono en segundo plano, si se cuenta con `ref_gestor` y `eval_id`, se insertará un registro en `tabla_notificacion` con `tipo_evento = 'IA_GENERACION_ERROR'`.
- **Ajuste en Frontend:** En `AiGenerationManager.ts`, se elimina la llamada a `/api/notificaciones/dispatch` (o se desactiva para generación IA) para evitar alertas duplicadas, manteniendo únicamente los eventos de interfaz local (toasts y refresco de listas de archivos).

### 4. Ciclo de Vida Multisesión: `resetActiveGenerationsMemory()` vs `hydrateUserAiGenerations(userId)`
- **Decisión:** Sustituir la purga destructiva de `localStorage` por un reseteo exclusivo de memoria reactiva en logout, y agregar un flujo de hidratación y sincronización en inicio de sesión.
- **En Logout (`authStore.ts`):**
  - Se invoca `resetActiveGenerationsMemory()`:
    1. Detiene y limpia el temporizador periódico `timerInterval`.
    2. Resetea el átomo en memoria `$activeAiGenerations.set([])`.
    3. Conserva intactos los datos en `localStorage` bajo `smarteval_ai_generations_v1`.
- **En Login / Carga de Perfil Docente (`authStore.ts`):**
  - Cuando se carga el perfil del usuario autenticado con `user.rol === 'DOCENTE'`, se invoca `hydrateUserAiGenerations(user.id)`.
  - `hydrateUserAiGenerations(userId)` realiza lo siguiente:
    1. Lee `localStorage.getItem(STORAGE_KEY)`.
    2. Descarta trabajos completados/erróneos con más de 24 horas de antigüedad para prevenir acumulación indefinida.
    3. Filtra los trabajos que corresponden a `userId`.
    4. Actualiza el átomo `$activeAiGenerations.set(userJobs)`.
    5. Si existen trabajos en estado `GENERANDO`:
       - Inicia el temporizador de conteo de segundos.
       - Ejecuta de inmediato `pollActiveJobsStatus()` consultando `/api/generate/status?job_id=...` para cada trabajo activo.
       - Si el backend informa que el trabajo ya terminó (`status === 'COMPLETADO'`), actualiza el trabajo a `COMPLETADO`, asigna `archivoId` y `urlEditor`, y persiste la actualización en `localStorage`.

### 5. Sincronización Reactiva de Ruta con ClientRouter de Astro
- **Decisión:** Mantener suscripción reactiva a `astro:page-load` y `popstate` dentro de `AiGenerationWidget.tsx` para sincronizar `currentPath`. Si la ruta no comienza con `/docente`, el widget retorna `null` inmediatamente.

## Diagramas de Arquitectura y Secuencia

### Ciclo Completo: Generación, Cierre de Sesión, Persistencia Backend y Rehidratación en Login
```mermaid
sequenceDiagram
    autonumber
    actor Docente
    participant UI as GenerarIaView / Widget
    participant Store as aiGenerationStore
    participant BFF as Astro BFF (/api/generate)
    participant AIService as FastAPI (ai-service)
    participant DB as Supabase (tabla_archivo / tabla_notificacion)

    Docente->>UI: Solicita generar material
    UI->>BFF: POST /api/generate/evaluation
    BFF->>AIService: POST /api/v1/generate/evaluation (202 Accepted)
    BFF-->>UI: 202 Accepted { job_id }
    UI->>Store: addGenerationJob({ id: job_id, userId: docente.id, estado: 'GENERANDO' })
    Note over Store: Guardado en localStorage con userId

    Docente->>UI: Cierra sesión (Logout)
    UI->>Store: resetActiveGenerationsMemory()
    Note over Store: Detiene timer, limpia $activeAiGenerations en RAM.<br/>localStorage permanece intacto.

    Note over AIService: Pipeline IA finaliza generación en background
    AIService->>DB: 1. Guarda PDF en tabla_archivo (Service Role)
    AIService->>DB: 2. Inserta notificación IA_GENERACION_COMPLETA en tabla_notificacion
    Note over DB: Supabase Realtime difunde el nuevo registro

    Docente->>UI: Inicia sesión nuevamente (Login Docente)
    UI->>Store: hydrateUserAiGenerations(docente.id)
    Store->>BFF: GET /api/generate/status?job_id=...
    BFF->>AIService: Consulta estado del job
    AIService-->>BFF: { status: 'COMPLETADO', archivo_id, url_editor }
    BFF-->>Store: Retorna estado completado
    Store->>UI: $activeAiGenerations se actualiza a 'COMPLETADO'
    UI->>Docente: Widget visible con tarjeta completada y botón "Abrir en Editor"
```

## Contratos de Datos e Interfaces

### 1. `frontend/src/core/stores/aiGenerationStore.ts`
```typescript
export interface AiGenerationJob {
    id: string;
    userId?: string; // Identificador del docente propietario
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

// Reseteo no destructivo de memoria reactiva en cierre de sesión
export const resetActiveGenerationsMemory = (): void => {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
    $activeAiGenerations.set([]);
};

// Rehidratación y sincronización de trabajos del docente autenticado
export const hydrateUserAiGenerations = async (userId: string): Promise<void> => {
    if (typeof window === 'undefined' || !userId) return;
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) return;
        const allJobs: AiGenerationJob[] = JSON.parse(stored);
        
        // Descartar trabajos de más de 24h
        const now = Date.now();
        const validJobs = allJobs.filter(j => (now - j.startTime) < 24 * 60 * 60 * 1000);
        
        const userJobs = validJobs.filter(j => j.userId === userId);
        $activeAiGenerations.set(userJobs);

        const hasPending = userJobs.some(j => j.estado === 'GENERANDO');
        if (hasPending) {
            startTimer();
            await pollActiveJobsStatus();
        }
    } catch (e) {
        console.error('[AiGenerationStore] Error al rehidratar trabajos de usuario:', e);
    }
};
```

### 2. Inserción de Notificación en `ai-service/services/template_persistence_service.py`
```python
# Inserción en tabla_notificacion tras guardar en tabla_archivo
notification_payload = {
    "ref_usuario": str(ref_gestor),
    "ref_evaluacion": eval_id,
    "ref_curso": str(ref_curso) if ref_curso else None,
    "ref_emisor": str(ref_gestor),
    "tipo_evento": "IA_GENERACION_COMPLETA",
    "titulo": f"Generación completada: {doc_clean_name}",
    "mensaje": f'El asistente IA finalizó la estructuración de "{doc_clean_name}". Haz clic para abrirlo en el editor.',
    "url_destino": f"/plantilla?archivoId={saved_record['id']}",
    "metadata": {
        "archivo_id": str(saved_record["id"]),
        "nombre_archivo": final_name,
        "tipo_documento": tipo_documento,
        "origen": "IA",
    },
    "leido": False,
}
supabase.table("tabla_notificacion").insert(notification_payload).execute()
```

## Risks / Trade-offs

- **[Riesgo] Crecimiento acumulativo de `localStorage` si no se depura:**
  - *Mitigación:* Se implementa una política de poda automática durante `hydrateUserAiGenerations` que elimina registros finalizados con más de 24 horas de antigüedad.
- **[Riesgo] Notificación duplicada si el cliente también la disparaba:**
  - *Mitigación:* Se elimina la llamada a `dispatchAiNotification` para eventos de generación en `AiGenerationManager.ts`, dejando que el backend sea la única fuente de verdad para la creación de notificaciones en `tabla_notificacion`.
- **[Riesgo] Fallo transitorio al consultar `/api/generate/status` al rehidratar en login:**
  - *Mitigación:* El temporizador reactivo ejecuta consultas periódicas cada 4 segundos para trabajos en estado `GENERANDO`, de modo que si la primera consulta falla por latencia de red, los siguientes ciclos completarán la sincronización.
