# Delta Spec: auth-access (data-privacy-policy)

## ADDED Requirements

### Requirement: Política Pública de Uso y Privacidad de Datos
El sistema DEBE (SHALL) proveer una página pública en `/privacidad` (`frontend/src/pages/privacidad.astro`) accesible tanto para visitantes anónimos como para usuarios autenticados, detallando el tratamiento de datos de SmartEval y enlazada desde `index.astro`, `auth.astro` y `StudentProfileView.tsx`.

#### Scenario: Acceso público a la política de privacidad sin autenticación
- **WHEN** un visitante anónimo o un usuario autenticado navega hacia `/privacidad`
- **THEN** el sistema renderiza `privacidad.astro` con estado HTTP 200 sin exigir inicio de sesión ni redirigir a `/auth` o al portal del rol.

#### Scenario: Contenido obligatorio de tratamiento de datos en /privacidad
- **WHEN** se renderiza la página `/privacidad`
- **THEN** presenta secciones claras que cubren: (1) identidad institucional `@utalca.cl` / `@alumnos.utalca.cl`, (2) trazabilidad QR anónima en cursos públicos, (3) notificaciones Web Push revocables, (4) procesamiento de documentos académicos con IA vía OpenRouter sin envío de datos personales de estudiantes, y (5) seguridad mediante cifrado TLS en tránsito y Row Level Security (RLS) en base de datos.

#### Scenario: Navegación hacia /privacidad desde landing, login y perfil estudiantil
- **WHEN** un usuario visita la landing (`index.astro`), la vista de autenticación (`auth.astro`) o su perfil de estudiante (`StudentProfileView.tsx`)
- **THEN** encuentra un enlace accesible (`href="/privacidad"`) claramente etiquetado que permite abrir la política de privacidad.
