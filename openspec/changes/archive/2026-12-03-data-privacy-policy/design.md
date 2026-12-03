# Diseño Técnico: Política Pública de Uso y Privacidad de Datos

## 1. Diagrama de Navegación y Acceso

```mermaid
flowchart LR
    Landing["/ (index.astro)"] -->|"Enlace Privacidad"| Privacy["/privacidad (privacidad.astro)"]
    Auth["/auth (auth.astro / AuthSection.astro)"] -->|"Enlace Privacidad"| Privacy
    Profile["/estudiante/perfil (StudentProfileView.tsx)"] -->|"Enlace Privacidad"| Privacy
    Privacy -->|"Volver a Inicio / Acceder"| Landing
```

## 2. Contratos de Interfaz y Rutas

### Página Astro: `frontend/src/pages/privacidad.astro`
- Utiliza `Layout.astro` o `EstudianteLayout.astro` con `requireAuth={false}` para garantizar acceso público sin redirecciones forzadas en SSR ni cliente.
- Respeta estrictamente `DESIGN.md`:
  - Superficies `bg-canvas` y tarjetas `bg-surface border border-border rounded-2xl` (sin degradados violeta/índigo ni `border-accent-on-rounded`).
  - Tipografía y jerarquía cromática institucional (`text-heading`, `text-body`, `text-neutral`, acentos `text-primary` `#004AC6`).
- Estructura semántica (`<main>`, `<header>`, `<section>` por cada pilar):
  1. **Identidad Institucional y Control de Acceso:** Correos `@utalca.cl` y `@alumnos.utalca.cl`, rol RBAC (`ESTUDIANTE`, `DOCENTE`, `ADMIN`) y autorización contextual de ayudantes.
  2. **Trazabilidad QR Anónima en Cursos Públicos:** Uso del parámetro `?src=qr` y acceso sin identificación personal en evaluaciones de cursos públicos.
  3. **Notificaciones Web Push Revocables:** Consentimiento del navegador, almacenamiento técnico de suscripción y revocación inmediata desde `/estudiante/perfil` o ajustes del navegador.
  4. **Procesamiento de Documentos con IA (OpenRouter):** Envío exclusivo de fragmentos documentales académicos para RAG/generación, sin incluir datos personales de estudiantes.
  5. **Seguridad de Infraestructura (TLS y RLS):** Cifrado TLS en tránsito vía Caddy y aislamiento por fila (Row Level Security) en PostgreSQL/Supabase.

### Puntos de Enlace
- `frontend/src/pages/index.astro`: Footer/franja inferior discreta con `<a href="/privacidad">Política de Privacidad</a>`.
- `frontend/src/pages/auth.astro` / `frontend/src/components/auth/AuthSection.astro`: Enlace `<a href="/privacidad">` bajo el formulario o tarjeta de acceso.
- `frontend/src/components/estudiantes/StudentProfileView.tsx`: Enlace `<a href="/privacidad">` en la zona inferior junto a `SmartEval v1.0 • Universidad de Talca`.

## 3. Análisis de RLS, Seguridad y AuthGuard

- **Sin impacto en esquema de base de datos ni políticas RLS:** La página `/privacidad` es contenido informativo estático/SSR que no consulta tablas de Supabase ni expone datos de usuarios.
- **Compatibilidad con `AuthGuard` y `auth-helpers.ts`:** Al no estar bajo `/estudiante/*`, `/docente/*` ni `/admin/*`, `/privacidad` no requiere autenticación ni dispara redirecciones en `index.astro`.
