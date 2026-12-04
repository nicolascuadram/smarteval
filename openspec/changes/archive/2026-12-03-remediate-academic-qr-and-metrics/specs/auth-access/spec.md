# Delta de Especificación: `auth-access`

## MODIFIED Requirements

### Requirement: Redirección Universal de Usuarios Autenticados desde Landing
El sistema DEBE (SHALL) redirigir desde `/` hacia su portal correspondiente (`getHomeRouteByRole`) a todo usuario autenticado (`ADMIN`, `DOCENTE`, `ESTUDIANTE`), manteniendo consistencia entre SSR, cliente y `isAuthorizedForPath('/', rol)`.

#### Scenario: Acceso de usuario autenticado a la landing redirige a su portal
- **WHEN** un usuario autenticado (`ADMIN`, `DOCENTE` o `ESTUDIANTE`) solicita `/`
- **THEN** `index.astro` (SSR) y `LandingAuthRedirect.tsx` (cliente) interceptan la carga y redirigen inmediatamente a su ruta de inicio, y `isAuthorizedForPath('/', rol)` retorna `false`.

#### Scenario: Redirección post-autenticación nunca envía a la landing
- **WHEN** un usuario completa el inicio de sesión
- **THEN** el sistema lo redirige a `getHomeRouteByRole(rol)` o al recurso solicitado, omitiendo redirecciones hacia `/` o `/auth`.
