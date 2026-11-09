# Design: Aislamiento Contextual y Restricción de Visibilidad del Widget de Generación IA

## Context
Ver `proposal.md` para la motivación y problemática identificada.
El componente `AiGenerationWidget` está montado en `Layout.astro` con la directiva `transition:persist="smarteval-ai-widget"`, permitiendo su permanencia durante la navegación por cliente (`ClientRouter`). Sin embargo, el estado en `$activeAiGenerations` persiste globalmente en `localStorage` bajo `smarteval_ai_generations_v1` sin asociar los trabajos a ningún `userId`, y el widget no inspecciona el rol del usuario autenticado ni la ruta activa del navegador.

## Goals / Non-Goals

**Goals:**
- Asegurar que `AiGenerationWidget` sea visible exclusivamente cuando:
  1. La ruta activa del navegador comience con `/docente` (rutas académicas de docentes).
  2. El usuario en sesión esté autenticado con el rol `DOCENTE`.
  3. Los trabajos mostrados pertenezcan explícitamente al `userId` del docente en sesión.
- Purgar el estado local de generaciones y detener los temporizadores de sondeo cuando el usuario cierre sesión o expire el token de autenticación.
- Sincronizar de forma reactiva la visibilidad del widget ante transiciones de Astro ClientRouter (`astro:page-load`).

**Non-Goals:**
- No se modifica la arquitectura del microservicio de IA (`ai-service` en FastAPI/Python).
- No se altera la estructura de la base de datos Supabase ni las políticas RLS.
- No se traslada el widget fuera de `Layout.astro`, preservando el patrón de persistencia visual sin parpadeos durante la navegación interna del docente.

## Decisions

### 1. Control de Visibilidad en el Componente React vs. Mover a Layouts Específicos
- **Decisión:** Mantener `<AiGenerationWidget client:idle transition:persist="smarteval-ai-widget" />` en `Layout.astro`, pero condicionar internamente el renderizado en `AiGenerationWidget.tsx` evaluando la ruta activa (`window.location.pathname.startsWith('/docente')`) y el rol del usuario en `$userProfile`.
- **Alternativa Descartada:** Mover el widget a `DocenteLayout.astro`. Al navegar a páginas con pantalla completa o layouts especializados del docente (o si el docente navega temporalmente), la instancia se destruiría y recrearía, interrumpiendo las animaciones y reanudaciones de SSE. El control interno en React es declarativo y previene cualquier fuga visual hacia vistas no docentes.

### 2. Aislamiento por Identidad en `AiGenerationJob`
- **Decisión:** Incorporar la propiedad `userId: string` en la interfaz `AiGenerationJob`.
- **Implementación:** Al momento de lanzar una generación en `AiGenerationManager.launchEvaluation` o `AiGenerationManager.launchInstrument`, se resuelve el `user.id` del docente autenticado y se registra en el trabajo. En `AiGenerationWidget`, se aplica un filtro: `jobs.filter(j => !j.userId || j.userId === user?.id)`.

### 3. Ciclo de Vida y Purga en Logout
- **Decisión:** Implementar la función `clearAiGenerations()` en `aiGenerationStore.ts`, la cual:
  1. Detiene y anula el temporizador periódico `timerInterval`.
  2. Limpia el átomo reactivo `$activeAiGenerations.set([])`.
  3. Remueve la clave `smarteval_ai_generations_v1` de `localStorage`.
- **Invocación:** Invocar `clearAiGenerations()` en `authStore.ts` dentro de `signOutAction()` y en el controlador de eventos `SIGNED_OUT` de Supabase.

### 4. Sincronización Reactiva de Ruta con ClientRouter de Astro
- **Decisión:** Manejar el estado reactivo de la ruta `currentPath` dentro de `AiGenerationWidget.tsx` suscribiéndose a los eventos de navegación de Astro (`astro:page-load`) y `popstate`.
- **Comportamiento:** Si el docente cambia de ruta mediante ClientRouter hacia una ruta no docente (ej. `/admin` si tuviese privilegios, o `/auth`), el estado de ruta se actualiza de inmediato y el widget retorna `null`.

```mermaid
flowchart TD
    Mount["AiGenerationWidget montado en DOM"] --> CheckPath{"pathname.startsWith('/docente')?"}
    CheckPath -- No --> Hide["Ocultar (return null)"]
    CheckPath -- Sí --> CheckAuth{"$authStatus === 'AUTHENTICATED' && user.rol === 'DOCENTE'?"}
    CheckAuth -- No --> Hide
    CheckAuth -- Sí --> FilterJobs["Filtrar trabajos por job.userId === user.id"]
    FilterJobs --> HasJobs{"¿Existen trabajos para este docente?"}
    HasJobs -- No --> Hide
    HasJobs -- Sí --> Render["Renderizar tarjetas flotantes de generación"]
```

## Contratos de Datos

### Actualización en `frontend/src/core/stores/aiGenerationStore.ts`
```typescript
export interface AiGenerationJob {
    id: string;
    userId?: string; // Identificador del docente propietario del trabajo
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

export const clearAiGenerations = (): void => {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
    $activeAiGenerations.set([]);
    if (typeof window !== 'undefined') {
        try {
            localStorage.removeItem(STORAGE_KEY);
        } catch (e) {
            console.error('[AiGenerationStore] Error al purgar localStorage:', e);
        }
    }
};
```

## Risks / Trade-offs

- **[Riesgo] Desfase temporal en hidratación de `$userProfile` al recargar:**
  - *Mitigación:* Durante el estado `INITIALIZING`, si el perfil aún no se carga, el widget espera de forma segura sin renderizar tarjetas hasta que se confirme la autenticación del docente.
- **[Riesgo] Trabajos legados en `localStorage` sin `userId`:**
  - *Mitigación:* Al filtrar los trabajos, si un trabajo no tiene `userId` pero el usuario autenticado es `DOCENTE` y se encuentra en ruta docente, se permite desplegarlo por compatibilidad hacia atrás o se migra asignando el `user.id` actual. En el cierre de sesión, la purga elimina cualquier residuo legado.
