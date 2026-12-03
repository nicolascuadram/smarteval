# Delta de Especificación: `qr-fast-access`

## MODIFIED Requirements

### Requirement: Captura de Video Óptico y Detección de Cámara Trasera
El componente de escáner DEBE (SHALL) inicializar la secuencia de video del dispositivo priorizando la cámara trasera o entorno (`facingMode: environment`) y configurar un cuadro de análisis continuo a una tasa constante de fotogramas.

#### Scenario: Selección automática de cámara trasera y respaldo
- **WHEN** el usuario accede a la página `/escaner` y el dispositivo cuenta con múltiples sensores de video,
- **THEN** `QrScanner` enumera las cámaras disponibles, busca coincidencias con etiquetas de entorno ('back', 'trasera', 'environment') o recurre a `devices[0]` como respaldo e inicia el flujo de captura.

#### Scenario: Activación y alternancia condicional de antorcha / linterna
- **WHEN** el dispositivo y el sensor activo reportan soporte de antorcha (`isTorchSupported === true`) y el usuario presiona el botón de flash,
- **THEN** el componente aplica la restricción de video `{ advanced: [{ torch: true }] }` encendiendo la linterna física del dispositivo; si no es soportado (`isTorchSupported === false`), el control de flash permanece oculto o deshabilitado.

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

### Requirement: Modo Proyección en Aula y Descarga de QR de Evaluación
El sistema DEBE (SHALL) proveer `EvaluationQrModal` para visualizar, proyectar a pantalla completa en el aula, descargar en PNG (480px, `#004AC6`) y copiar el enlace directo de una evaluación, asegurando `?src=qr` en los QR generados y estampados.

#### Scenario: Generación de QR de evaluación con trazabilidad y copia directa
- **WHEN** un docente abre `EvaluationQrModal.tsx` para una evaluación,
- **THEN** el modal genera un código QR PNG de 480px en color `#004AC6` apuntando a `/e/[id]?src=qr` para escaneo/descarga (`QR_EVAL_*.png`), mientras que el botón "Copiar enlace" copia `/e/[id]` sin `?src=qr` para distinguir accesos `DIRECT_LINK`.

#### Scenario: Activación de Modo Proyección en Aula y salida con Escape
- **WHEN** el docente activa el "Modo Proyección en Aula" en `EvaluationQrModal.tsx`,
- **THEN** se renderiza una vista fija a pantalla completa (`fixed inset-0 z-50`) optimizada para proyector con soporte de `requestFullscreen()` y salida mediante la tecla `Escape` o el botón de cierre.

#### Scenario: Estampado de QR con ?src=qr en archivos PDF y plantillas
- **WHEN** un docente habilita la inyección de QR en `UploadFileModal.tsx`, `FileSettingsModal.tsx` o `plantilla/index.astro`,
- **THEN** la URL estampada en el documento incluye `?src=qr` (`/e/[id]?src=qr`).

### Requirement: Código QR de Curso y Acceso Directo (/c/[id])
El sistema DEBE (SHALL) proveer `CourseQrModal` para proyectar y descargar el código QR de una asignatura (`/c/[id]?src=qr`), y la ruta SSR `/c/[id].astro` para resolver el acceso estudiantil y de equipo docente/gestores según visibilidad pública o restringida.

#### Scenario: Proyección y descarga de QR de curso
- **WHEN** un docente abre `CourseQrModal.tsx` desde el detalle de su asignatura,
- **THEN** se genera un QR PNG de 480px (`#004AC6`) apuntando a `/c/[id]?src=qr` con soporte de Modo Proyección en Aula, descarga `QR_<CODIGO>_<PERIODO>.png` y copia de enlace.

#### Scenario: Acceso a curso público o restringido vía /c/[id]
- **WHEN** un usuario escanea el QR de un curso y accede a `/c/[id]?src=qr`,
- **THEN** si `StudentAccessService.isCoursePublic` es verdadero redirige inmediatamente a `/estudiante/curso/[id]`; si el curso tiene lista blanca en `tabla_control_acceso`, exige sesión (`/auth?redirect=...`) y valida membresía en `tabla_control_acceso`, rol `ADMIN`, titularidad del curso o membresía en `tabla_gestor_curso` antes de redirigir o mostrar acceso denegado.
