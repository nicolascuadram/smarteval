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

- **Estampado Dinámico de QR en PDF:** Inyección de códigos QR de alta resolución en esquinas configurables de documentos PDF (`QrPdfService`) con `?src=qr` antes de su descarga o impresión masiva.
- **Modo Proyección en Aula y QR de Cursos:** Generación de códigos QR PNG rasterizados (480px, `#004AC6`) para evaluaciones (`EvaluationQrModal`) y asignaturas (`CourseQrModal`), con modo proyección a pantalla completa y descarga PNG.
- **Escaneo Óptico en Navegador y PWA:** Componente de captura de video en vivo (`QrScanner`) utilizando la API de MediaDevices y la librería `html5-qrcode`, con selección de cámara trasera (respaldo a `devices[0]`) y control condicional de flash/antorcha (`isTorchSupported`).
- **Resiliencia de Acceso (Fallback Manual):** Modal de ingreso manual de código que redirige a `/e/[codigo]` (registrado como `DIRECT_LINK`) para garantizar el acceso en dispositivos sin cámara o con permisos bloqueados.
- **Trazabilidad y Métricas de Acceso:** Registro atómico en `tabla_acceso` del tipo de acceso (`QR_SCAN` vs. `DIRECT_LINK`) únicamente cuando la evaluación es `VISIBLE`, distinguiendo estudiantes autenticados de accesos anónimos/invitados.
- **Auto-Suscripción Silenciosa:** Vinculación automática e idempotente (`upsert` con `ignoreDuplicates: true`) del estudiante autenticado en `tabla_suscripcion` para habilitar alertas en tiempo real y Web Push.
- **Resolución Unificada, Cursos y Cascada JIT:** Rutas SSR `/e/[id]` (con cascada Just-In-Time de archivos programados) y `/c/[id]` (resolución de cursos públicos vs. restringidos por `tabla_control_acceso`).

---

### Invariantes del Sistema

- `INV-QR-01 (Trazabilidad Mandatoria):` Todo escaneo exitoso de evaluación desde `QrScanner` y todo QR generado para evaluaciones (`EvaluationQrModal.tsx`, `UploadFileModal.tsx`, `FileSettingsModal.tsx`, `plantilla/index.astro`) DEBE incluir `?src=qr` (o `&src=qr`); los enlaces copiados manualmente omiten `?src=qr` para registrar `DIRECT_LINK`.
- `INV-QR-02 (Estampado No Destructivo):` La inyección del código QR en un PDF debe realizarse sobre una copia en memoria o generar una variante procesada, preservando el archivo original intacto (`_raw.pdf`) en el storage para permitir reposicionamientos.
- `INV-QR-03 (Acceso Anónimo Permitido en Cursos Públicos):` Las evaluaciones pertenecientes a cursos públicos (`fn_es_curso_publico = true`) DEBEN permitir el acceso de lectura y el registro de acceso anónimo (`ref_usuario = NULL`) en `tabla_acceso` cuando la evaluación es `VISIBLE`.
- `INV-QR-04 (Protección de Cursos Restringidos):` Si un curso posee registros en `tabla_control_acceso` (`!fn_es_curso_publico`), el escaneo QR no otorga acceso automático; `/c/[id]` y `EvaluationAccessGuard` DEBEN exigir autenticación y verificar membresía en `tabla_control_acceso`, `tabla_gestor_curso` o rol `ADMIN`.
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

export interface Acceso {
    id: string;
    ref_evaluacion: string;
    ref_usuario: string | null;
    tipo_acceso: TipoAcceso;
    created_at: string;
}

export interface EvaluationQrModalProps {
    evaluation: Evaluacion | null;
    courseName?: string;
    isOpen: boolean;
    onClose: () => void;
}

export interface CourseQrModalProps {
    course: Curso | null;
    isOpen: boolean;
    onClose: () => void;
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

#### Scenario: Selección automática de cámara trasera y respaldo
- **WHEN** el usuario accede a la página `/escaner` y el dispositivo cuenta con múltiples sensores de video,
- **THEN** `QrScanner` enumera las cámaras disponibles, busca coincidencias con etiquetas de entorno ('back', 'trasera', 'environment') o recurre a `devices[0]` como respaldo e inicia el flujo de captura.

#### Scenario: Activación y alternancia condicional de antorcha / linterna
- **WHEN** el dispositivo y el sensor activo reportan soporte de antorcha (`isTorchSupported === true`) y el usuario presiona el botón de flash,
- **THEN** el componente aplica la restricción de video `{ advanced: [{ torch: true }] }` encendiendo la linterna física del dispositivo; si no es soportado, el control de flash permanece oculto o deshabilitado.

---

### Requirement: Decodificación Háptica y Redirección de Acceso
Al detectar un código QR válido, el escáner DEBE (SHALL) emitir retroalimentación sensorial háptica en dispositivos compatibles, detener la cámara y redirigir inmediatamente a la ruta de destino (anexando `?src=qr` en rutas `/e/`).

#### Scenario: Escaneo exitoso con vibración y parámetro src
- **WHEN** el escáner decodifica una cadena correspondiente a una URL `/e/...` o código de evaluación (ej: `CERT-MAT101`),
- **THEN** se dispara una vibración háptica `[80, 40, 80]` ms vía `navigator.vibrate`, se muestra notificación de éxito y se redirige el navegador a `/e/CERT-MAT101?src=qr`.

---

### Requirement: Contingencia de Acceso por Entrada Manual
El sistema DEBE (SHALL) ofrecer una alternativa de ingreso de código alfanumérico para estudiantes en dispositivos sin soporte de cámara o con permisos bloqueados, redirigiendo sin parámetro `?src=qr`.

#### Scenario: Uso del modal de código manual ante permiso de cámara denegado
- **WHEN** el navegador bloquea el acceso a la cámara o el usuario presiona "Ingresar código manual",
- **THEN** el sistema despliega un diálogo emergente donde el usuario digita el identificador de la evaluación y es redirigido a `/e/[codigo]` (sin `?src=manual`), registrándose el acceso como `DIRECT_LINK`.

---

### Requirement: Registro de Auditoría de Accesos
El sistema DEBE (SHALL) registrar cada acceso a una evaluación `VISIBLE` en `tabla_acceso`, clasificando el origen entre `QR_SCAN` y `DIRECT_LINK`, y omitiendo el registro si la evaluación está `OCULTO`.

#### Scenario: Registro de escaneo de estudiante autenticado
- **WHEN** un estudiante con sesión activa ingresa a `/e/[id]?src=qr` sobre una evaluación `VISIBLE`,
- **THEN** el guardián de evaluación invoca `StudentService.recordAccess` insertando un registro en `tabla_acceso` con `tipo_acceso = 'QR_SCAN'` y `ref_usuario = auth.uid()`.

#### Scenario: Omisión de registro en evaluación oculta
- **WHEN** un usuario accede a `/e/[id]` mientras la evaluación permanece en estado `OCULTO`,
- **THEN** `EvaluationAccessGuard` bloquea la vista y omite invocar `StudentService.recordAccess` para no contaminar las métricas de acceso.

#### Scenario: Registro de acceso anónimo en curso público
- **WHEN** un visitante sin sesión activa accede a una evaluación `VISIBLE` de un curso público mediante código QR,
- **THEN** se inserta un registro en `tabla_acceso` con `tipo_acceso = 'QR_SCAN'` y `ref_usuario = NULL`.

---

### Requirement: Auto-Suscripción Silenciosa de Estudiantes
Al registrar el acceso a una evaluación, el sistema DEBE (SHALL) suscribir automáticamente al estudiante registrado en `tabla_suscripcion` de forma idempotente para habilitar alertas en tiempo real.

#### Scenario: Auto-suscripción post-escaneo
- **WHEN** el método `StudentService.recordAccess` se ejecuta con un `userId` válido,
- **THEN** se ejecuta silenciosamente un `upsert` sobre `tabla_suscripcion` con `{ onConflict: 'ref_evaluacion,ref_usuario', ignoreDuplicates: true }` asociando al usuario con la evaluación sin fallar ante duplicados.

---

### Requirement: Modo Proyección en Aula y Descarga de QR de Evaluación
El sistema DEBE (SHALL) proveer `EvaluationQrModal` para visualizar, proyectar a pantalla completa en el aula, descargar en PNG (480px, `#004AC6`) y copiar el enlace directo de una evaluación.

#### Scenario: Generación de QR de evaluación con trazabilidad y copia directa
- **WHEN** un docente abre `EvaluationQrModal.tsx` para una evaluación,
- **THEN** el modal genera un código QR PNG de 480px en color `#004AC6` apuntando a `/e/[id]?src=qr` para escaneo/descarga (`QR_EVAL_*.png`), mientras que el botón "Copiar enlace" copia `/e/[id]` sin `?src=qr` para distinguir accesos `DIRECT_LINK`.

#### Scenario: Activación de Modo Proyección en Aula y salida con Escape
- **WHEN** el docente activa el "Modo Proyección en Aula" en `EvaluationQrModal.tsx`,
- **THEN** se renderiza una vista fija a pantalla completa (`fixed inset-0 z-50`) optimizada para proyector con soporte de `requestFullscreen()` y salida mediante la tecla `Escape` o el botón de cierre.

---

### Requirement: Código QR de Curso y Acceso Directo (/c/[id])
El sistema DEBE (SHALL) proveer `CourseQrModal` para proyectar y descargar el código QR de una asignatura (`/c/[id]?src=qr`) informando al docente que el acceso al curso exige autenticación institucional, y la ruta SSR `/c/[id].astro` DEBE (SHALL) exigir sesión mediante una pantalla intermedia explicativa para visitantes sin autenticar antes de resolver el acceso estudiantil según visibilidad pública o restringida.

#### Scenario: Proyección y descarga de QR de curso
- **WHEN** un docente abre `CourseQrModal.tsx` desde el detalle de su asignatura o activa el "Modo Proyección en Aula"
- **THEN** se genera un QR PNG de 480px (`#004AC6`) apuntando a `/c/[id]?src=qr` con soporte de Modo Proyección en Aula, descarga `QR_<CODIGO>_<PERIODO>.png` y copia de enlace, y tanto el modal como la vista de proyección muestran un aviso claro explicando que el QR de asignatura exige autenticación institucional (a diferencia del QR de evaluación).

#### Scenario: Visitante sin sesión escanea QR de curso público o restringido (/c/[id])
- **WHEN** un usuario sin sesión activa (`!user`) accede a `/c/[id]` o `/c/[id]?src=qr` (sea el curso público o restringido)
- **THEN** `/c/[id].astro` no redirige abruptamente a `/auth` ni a `/estudiante/curso/[id]`, sino que renderiza una pantalla intermedia siguiendo el patrón visual de `EvaluationAccessGuard.tsx` con `LockIcon`, pill informativo (`Acceso Institucional` o `Acceso Restringido`), explicación contextual en español y botón primario `Iniciar Sesión Institucional` apuntando a `/auth?redirect=<returnUrl>` (preservando `?src=qr` si estaba presente).

#### Scenario: Acceso a curso público o restringido vía /c/[id]
- **WHEN** un estudiante autenticado escanea el QR de un curso y accede a `/c/[id]?src=qr`
- **THEN** si `StudentAccessService.isCoursePublic` es verdadero redirige inmediatamente a `/estudiante/curso/[id]`; si el curso tiene lista blanca en `tabla_control_acceso`, valida titularidad, rol `ADMIN`, membresía en `tabla_gestor_curso` o presencia en `tabla_control_acceso` antes de redirigir a `/estudiante/curso/[id]` o mostrar acceso denegado.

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
| `frontend/src/components/escaner/QrScanner.tsx` | Componente interactivo de escaneo óptico, control de cámaras, linterna (`isTorchSupported`), háptico y fallback manual (`/e/[codigo]`). |
| `frontend/src/pages/escaner.astro` | Página accesible para estudiantes que aloja el componente de escáner QR. |
| `frontend/src/components/evaluaciones/EvaluationQrModal.tsx` | Modal de QR de evaluación PNG 480px (`?src=qr`), copia de enlace directo, descarga y Modo Proyección en Aula. |
| `frontend/src/components/cursos/CourseQrModal.tsx` | Modal de QR de asignatura PNG 480px (`/c/[id]?src=qr`), descarga y Modo Proyección en Aula. |
| `frontend/src/pages/c/[id].astro` | Endpoint SSR público para resolución de cursos desde QR (públicos vs. restringidos por `tabla_control_acceso`). |
| `frontend/src/components/archivos/UploadFileModal.tsx` | Estampado opcional de QR (`?src=qr`) al subir archivos PDF. |
| `frontend/src/components/archivos/FileSettingsModal.tsx` | Re-procesamiento de posición de estampa QR (`?src=qr`) sobre `_raw.pdf`. |
| `frontend/src/services/documents/QrPdfService.ts` | Servicio de generación e inyección gráfica de códigos QR en documentos PDF mediante `pdf-lib` y `qrcode`. |
| `frontend/src/pages/e/[id].astro` | Endpoint SSR público para resolución de evaluaciones por UUID, con soporte de cascada JIT. |
| `frontend/src/components/evaluaciones/EvaluationAccessGuard.tsx` | Guardián cliente que verifica autorización de cursos restringidos (whitelist y gestores) y registra acceso solo cuando `estado === 'VISIBLE'`. |
| `frontend/src/services/academic/StudentService.ts` | Métodos `recordAccess` (con `upsert` en `tabla_suscripcion`), `getRecentEvaluations` y `getDiscoveredCourses` basados en `tabla_acceso`. |
| `backend/dev/schema.sql` (L20-22, L261-285, L470-475, L860-871) | Definición DDL de enum `tipo_acceso`, `tabla_acceso`, claves foráneas, índices y función `fn_es_curso_publico`. |
| `backend/dev/rls_policies.sql` (L598-632) | Políticas RLS que permiten inserciones públicas de acceso y restringen la lectura a propietarios y docentes. |
