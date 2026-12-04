# Propuesta de Cambio: Política Pública de Uso y Privacidad de Datos

## Why

SmartEval opera con cuentas institucionales de la Universidad de Talca (`@utalca.cl` y `@alumnos.utalca.cl`), trazabilidad de accesos vía códigos QR, suscripciones Web Push y procesamiento de documentos académicos mediante inteligencia artificial (OpenRouter). Actualmente no existe una página pública que informe de forma clara, transparente y verificable cómo se recopilan, protegen y utilizan estos datos, ni enlaces visibles desde los flujos de acceso y perfil estudiantil.

## What Changes

- **Nueva página pública `/privacidad` (`frontend/src/pages/privacidad.astro`):**
  - Accesible sin autenticación previa (`requireAuth={false}` y sin redirección automática para sesiones activas).
  - Expone los 5 pilares de privacidad y tratamiento de datos de SmartEval:
    1. **Identidad institucional:** Uso exclusivo de correos `@utalca.cl` y `@alumnos.utalca.cl` (y cuenta `ADMIN`) para autenticación, control de roles (RBAC) y autorización de acceso a evaluaciones.
    2. **Trazabilidad QR anónima en cursos públicos:** Los accesos a evaluaciones de cursos públicos mediante códigos QR (`?src=qr`) no exigen registro de identidad personal; solo los usuarios autenticados registran su historial académico personal.
    3. **Notificaciones Web Push revocables:** Las suscripciones push del navegador son opcionales, almacenan únicamente el endpoint y llaves criptográficas del dispositivo, y pueden revocarse en cualquier momento desde el perfil o la configuración del navegador.
    4. **Procesamiento de documentos con IA vía OpenRouter:** Los documentos académicos indexados para RAG o generación de material se procesan a través de OpenRouter sin enviar datos personales de estudiantes (RUT, correos, nombres o calificaciones).
    5. **Seguridad en tránsito y persistencia (TLS/RLS):** Toda comunicación viaja cifrada mediante TLS (Caddy/HTTPS) y el acceso a datos en PostgreSQL/Supabase está aislado mediante políticas Row Level Security (RLS).
- **Enlaces accesibles hacia `/privacidad`:**
  - `frontend/src/pages/index.astro`: Enlace visible en el pie/zona inferior de la landing pública.
  - `frontend/src/pages/auth.astro` (o `AuthSection.astro`): Enlace discreto junto al formulario de acceso/registro.
  - `frontend/src/components/estudiantes/StudentProfileView.tsx`: Enlace en el pie de perfil estudiantil junto a la versión de SmartEval.

## Capabilities

### Modified Capabilities
- `auth-access`: Incorporación de la página pública `/privacidad` y su enlace desde `index.astro`, `auth.astro` y `StudentProfileView.tsx` como parte de la transparencia en identidad y acceso.

## Out of Scope

- Banners de consentimiento de cookies de terceros (SmartEval no utiliza cookies publicitarias ni analítica externa).
- Flujos bloqueantes de aceptación de términos con checkbox obligatorio en el registro o tabla de auditoría de consentimientos en base de datos.
- Mecanismos automatizados de exportación o eliminación self-service de cuentas.
