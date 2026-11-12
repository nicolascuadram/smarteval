---
module: qr-fast-access
subsystem: student-experience
criticality: high
status: living
tags:
  - qr
  - scanner
  - camera
  - pdf-stamping
  - access-tracking
---

# Acceso Rápido y Escáner QR (qr-fast-access)

## Purpose

El módulo de Acceso Rápido y Escáner QR (`qr-fast-access`) constituye el puente físico-digital fundamental de SmartEval. Permite a los estudiantes acceder de forma inmediata y sin fricción al repositorio digital de una evaluación (enunciados, pautas, materiales y canales de consulta) mediante el escaneo de un código QR impreso en el instrumento físico o proyectado en el aula.

Asimismo, provee a los docentes y gestores las capacidades para estampar dinámicamente códigos QR en la primera página de las pruebas en PDF antes de imprimirlas, y al sistema el registro auditable de accesos en `tabla_acceso` para alimentar las métricas académicas y el descubrimiento dinámico de cursos en el panel del estudiante.

---

### Bounded Context y Responsabilidades

- **Estampado Dinámico de QR en PDF:** Inyección de códigos QR vectoriales/rasterizados de alta resolución en esquinas configurables de documentos PDF (`QrPdfService`) antes de su descarga o impresión masiva.
- **Escaneo Óptico en Navegador y PWA:** Componente de captura de video en vivo (`QrScanner`) utilizando la API de MediaDevices y la librería `html5-qrcode`, con selección inteligente de cámara trasera y control de flash/antorcha.
- **Resiliencia de Acceso (Fallback Manual):** Modal de ingreso manual de código o slug para garantizar el acceso en dispositivos que carezcan de cámara, tengan el sensor averiado o con permisos bloqueados.
- **Trazabilidad y Métricas de Acceso:** Registro atómico en `tabla_acceso` del tipo de acceso (`QR_SCAN` vs. `DIRECT_LINK`), distinguiendo estudiantes autenticados de accesos anónimos/invitados.
- **Auto-Suscripción Silenciosa:** Vinculación automática e inmediata del estudiante autenticado a la evaluación escaneada (`tabla_suscripcion`) para habilitar la recepción de alertas en tiempo real y notificaciones Web Push.
- **Resolución Unificada y Cascada JIT:** Página pública `/e/[id]` capaz de resolver tanto UUIDs canónicos como slugs amigables (`slug_url`), activando la cascada Just-In-Time de archivos programados si la evaluación se encontraba oculta al momento del escaneo.

---

### Invariantes del Sistema

- `INV-QR-01 (Trazabilidad Mandatoria):` Todo escaneo exitoso desde la cámara debe redirigir a la URL de destino agregando el parámetro de trazabilidad `?src=qr` o `&src=qr`.
- `INV-QR-02 (Estampado No Destructivo):` La inyección del código QR en un PDF debe realizarse sobre una copia en memoria o generar una variante procesada, preservando el archivo original intacto (`_raw.pdf`) en el storage para permitir reposicionamientos.
- `INV-QR-03 (Acceso Anónimo Permitido en Cursos Públicos):` Las evaluaciones pertenecientes a cursos con visibilidad pública DEBEN permitir el acceso de lectura y el registro de acceso anónimo (`ref_usuario = NULL`) en `tabla_acceso`.
- `INV-QR-04 (Protección de Cursos Restringidos):` Si la evaluación pertenece a un curso privado (`es_restringido = true`), el escaneo QR no otorga acceso automático a los materiales; el guardián `EvaluationAccessGuard` DEBE exigir autenticación y verificar la presencia del correo en `tabla_control_acceso`.
- `INV-QR-05 (Cascada JIT en Escaneo):` Si un estudiante escanea el QR de una evaluación en estado `OCULTO` pero la fecha de disponibilidad de sus pautas o materiales ya se cumplió, el endpoint SSR DEBE ejecutar la revelación inmediata antes de resolver el estado para no mostrar una pantalla errónea de "No disponible".

---

### Contratos de Datos e Interfaces

```typescript
export type QrCornerPosition = 'TOP_RIGHT' | 'TOP_LEFT' | 'BOTTOM_RIGHT' | 'BOTTOM_LEFT';

export interface QrInjectionOptions {
    position?: QrCornerPosition;
    size?: number;   // Tamaño en puntos tipográficos (default: 55)
    margin?: number; // Margen respecto al borde de página (default: 20)
}

export type TipoAcceso = 'QR_SCAN' | 'DIRECT_LINK';

export interface AccesoRegistroParams {
    evalId: string;
    userId?: string | null;
    accessType?: TipoAcceso;
}

export interface AccesoRecord {
    id: string;
    ref_evaluacion: string;
    ref_usuario: string | null;
    tipo_acceso: TipoAcceso;
    created_at: string;
}
```

---

## Requirements

### Requirement: Estampado de Código QR en Instrumentos PDF
El servicio de documentos DEBE (SHALL) generar códigos QR de alta resolución e incrustarlos en la primera página de archivos PDF en cualquiera de las cuatro esquinas especificadas con márgenes y dimensiones configurables.

#### Scenario: Inyección de QR en esquina superior derecha
- **WHEN** un docente solicita descargar o procesar un archivo PDF para una evaluación con URL asignada seleccionando la posición `TOP_RIGHT`,
- **THEN** `QrPdfService.injectQrToPdf` genera el PNG del QR con nivel de corrección de error 'M', calcula las coordenadas `(width - margin - size, height - margin - size)` sobre la primera página, estampa la imagen y retorna los bytes del PDF modificado.

#### Scenario: Validación de documento PDF sin páginas
- **WHEN** se suministra un búfer de bytes de PDF que no contiene ninguna página válida,
- **THEN** el servicio rechaza la operación lanzando una excepción explicativa sin corromper el almacenamiento.

---

### Requirement: Captura de Video Óptico y Detección de Cámara Trasera
El componente de escáner DEBE (SHALL) inicializar la secuencia de video del dispositivo priorizando la cámara trasera o entorno (`facingMode: environment`) y configurar un cuadro de análisis continuo a una tasa constante de fotogramas.

#### Scenario: Selección automática de cámara trasera
- **WHEN** el usuario accede a la página `/escaner` y el dispositivo cuenta con múltiples sensores de video,
- **THEN** `QrScanner` enumera las cámaras disponibles, busca coincidencias con etiquetas de entorno ('back', 'trasera', 'environment') e inicia el flujo de captura en el sensor posterior.

#### Scenario: Activación y alternancia de antorcha / linterna
- **WHEN** el dispositivo y el sensor activo soportan capacidades de antorcha (`torchFeature`) y el usuario presiona el botón de flash,
- **THEN** el componente aplica la restricción de video `{ advanced: [{ torch: true }] }` encendiendo la linterna física del dispositivo.

---

### Requirement: Decodificación Háptica y Redirección de Acceso
Al detectar un código QR válido, el escáner DEBE (SHALL) emitir retroalimentación sensorial háptica en dispositivos compatibles, detener la cámara y redirigir inmediatamente a la ruta de la evaluación anexando el parámetro de trazabilidad `src=qr`.

#### Scenario: Escaneo exitoso con vibración y parámetro src
- **WHEN** el escáner decodifica una cadena correspondiente a una URL completa o slug de evaluación (ej: `CERT-MAT101`),
- **THEN** se dispara una vibración háptica `[80, 40, 80]` ms vía `navigator.vibrate`, se muestra notificación de éxito y se redirige el navegador a `/e/CERT-MAT101?src=qr`.

---

### Requirement: Contingencia de Acceso por Entrada Manual
El sistema DEBE (SHALL) ofrecer una alternativa de ingreso de código alfanumérico para estudiantes en dispositivos sin soporte de cámara o con permisos bloqueados.

#### Scenario: Uso del modal de código manual ante permiso de cámara denegado
- **WHEN** el navegador bloquea el acceso a la cámara o el usuario presiona "Ingresar código manual",
- **THEN** el sistema despliega un diálogo emergente donde el usuario digita el identificador o slug de la evaluación y es redirigido a `/e/[codigo]?src=manual`.

---

### Requirement: Registro de Auditoría de Accesos
El sistema DEBE (SHALL) registrar cada acceso a una evaluación en `tabla_acceso`, clasificando el origen entre escaneo de código QR (`QR_SCAN`) y enlace directo (`DIRECT_LINK`).

#### Scenario: Registro de escaneo de estudiante autenticado
- **WHEN** un estudiante con sesión activa ingresa a `/e/[id]?src=qr`,
- **THEN** el guardián de evaluación invoca `StudentService.recordAccess` insertando un registro en `tabla_acceso` con `tipo_acceso = 'QR_SCAN'` y `ref_usuario = auth.uid()`.

#### Scenario: Registro de acceso anónimo en curso público
- **WHEN** un visitante sin sesión activa accede a una evaluación de un curso público mediante código QR,
- **THEN** se inserta un registro en `tabla_acceso` con `tipo_acceso = 'QR_SCAN'` y `ref_usuario = NULL`.

---

### Requirement: Auto-Suscripción Silenciosa de Estudiantes
Al registrar el acceso a una evaluación, el sistema DEBE (SHALL) suscribir automáticamente al estudiante registrado en `tabla_suscripcion` para que comience a recibir alertas en tiempo real sobre futuros materiales o cambios.

#### Scenario: Auto-suscripción post-escaneo
- **WHEN** el método `StudentService.recordAccess` se ejecuta con un `userId` válido,
- **THEN** se ejecuta de manera silenciosa una inserción en `tabla_suscripcion` asociando al usuario con la evaluación, ignorando errores si la suscripción ya existía previamente.

---

### Requirement: Resolución de Enlaces Públicos y Cascada Just-In-Time
La ruta de evaluación `/e/[id]` DEBE (SHALL) admitir identificadores UUID y slugs legibles, ejecutando una verificación de revelación Just-In-Time sobre evaluaciones en estado oculto con materiales programados ya cumplidos.

#### Scenario: Acceso a evaluación por slug amigable
- **WHEN** una petición HTTP consulta la ruta `/e/calculo-certamen-1`,
- **THEN** el servicio localiza la evaluación mediante `EvaluationService.getEvaluationBySlug`, verifica el control de acceso del curso y renderiza la vista de recursos.

#### Scenario: Activación de cascada JIT en evaluación oculta
- **WHEN** un estudiante escanea el código QR de una evaluación que se encuentra en estado `OCULTO` pero cuya fecha de publicación de materiales programados ya se alcanzó,
- **THEN** el controlador SSR ejecuta `NotificationDispatcherService.processScheduledFiles()`, promueve la evaluación a `VISIBLE` y muestra los recursos disponibles de inmediato al estudiante.

---

## Audit & Code Mapping

| Componente / Archivo | Rol en el Módulo |
| :--- | :--- |
| `frontend/src/components/escaner/QrScanner.tsx` | Componente interactivo de escaneo óptico, control de cámaras, linterna, háptico y fallback manual. |
| `frontend/src/pages/escaner.astro` | Página accesible para estudiantes que aloja el componente de escáner QR. |
| `frontend/src/services/documents/QrPdfService.ts` | Servicio de generación e inyección gráfica de códigos QR en documentos PDF mediante `pdf-lib` y `qrcode`. |
| `frontend/src/pages/e/[id].astro` | Endpoint SSR público para resolución de evaluaciones por UUID o slug, con soporte de cascada JIT. |
| `frontend/src/components/evaluaciones/EvaluationAccessGuard.tsx` | Guardián cliente que verifica la autorización de cursos restringidos y dispara el registro de acceso. |
| `frontend/src/services/academic/StudentService.ts` | Métodos `recordAccess`, `getRecentEvaluations` y `getDiscoveredCourses` basados en `tabla_acceso`. |
| `backend/dev/schema.sql` (L210-232, L405-408) | Definición DDL de `tabla_acceso`, enum `tipo_acceso`, claves foráneas e índices de rendimiento. |
| `backend/dev/rls_policies.sql` (L362-396) | Políticas RLS que permiten inserciones públicas de acceso y restringen la lectura a propietarios y docentes. |
