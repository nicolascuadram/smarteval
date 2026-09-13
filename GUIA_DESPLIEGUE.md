# Guía de Despliegue y Arquitectura — SmartEval

Esta guía documenta la arquitectura de contenedores, la configuración unificada y los tres entornos de despliegue disponibles para el proyecto **SmartEval**.

---

## 1. Arquitectura General y Red Interna

El sistema SmartEval consolida tanto el Frontend (Astro SSR + React) como el Backend (Supabase Self-Hosted) bajo una misma red interna de Docker (`smarteval-network`), gestionada por un proxy inverso **Caddy**:

```
                              INTERNET / CLIENTES
                                       │
            ┌──────────────────────────┴──────────────────────────┐
            ▼                                                     ▼
    [Desarrollo Local]                                   [Pruebas Públicas]
   https://localhost                                https://*.trycloudflare.com
   https://studio.localhost                                       │
            │                                             (Cloudflare Tunnel)
            │                                                     │
            └──────────────────────────┬──────────────────────────┘
                                       ▼
                       ┌───────────────────────────────┐
                       │       smarteval-caddy         │
                       │     (Reverse Proxy HTTPS)     │
                       └───────────────┬───────────────┘
                                       │
                 ┌─────────────────────┴─────────────────────┐
                 │                                           │
         Rutas de API Supabase                        Rutas de Aplicación
 (/auth/v1/*, /rest/v1/*, /storage/v1/*)                    (Todo lo demás)
                 │                                           │
                 ▼                                           ▼
      ┌─────────────────────┐                     ┌─────────────────────┐
      │    supabase-kong    │                     │  smarteval-frontend │
      │    (API Gateway)    │◄────(0ms Docker)────┤     (Astro SSR)     │
      └──────────┬──────────┘                     └─────────────────────┘
                 │
  ┌──────────────┼──────────────┬──────────────┐
  ▼              ▼              ▼              ▼
[auth]        [rest]        [storage]      [db: Postgres]
```

### Principales Ventajas Arquitecturales:
- **Comunicación SSR a 0ms:** En el servidor (Node SSR), el frontend se comunica directamente con Kong mediante la red interna de Docker (`INTERNAL_SUPABASE_URL=http://kong:8000`), sin salir a internet ni generar latencia externa.
- **Detección Dinámica de Origen:** En el navegador del cliente, el cliente de Supabase utiliza `window.location.origin`. Esto significa que la aplicación funciona de inmediato tanto en `https://localhost` como bajo cualquier URL dinámica de túnel (`https://*.trycloudflare.com`) sin requerir recompilar el frontend ni editar archivos de entorno.
- **Gestión Centralizada:** Un único archivo maestro `/.env` en la raíz controla todas las variables de Frontend, Caddy, Cloudflare Tunnel y los servicios de Supabase.

---

## 2. Los Tres Entornos de Ejecución

### Entorno 1: Desarrollo Local (`localhost`)
Pensado para desarrollo continuo en el equipo del programador.
- **Comando:**
  ```bash
  pnpm run dev
  ```
- **Acceso:**
  - Frontend: `https://localhost`
  - Supabase Studio: `https://studio.localhost` (Credenciales por defecto: usuario `smartadmin`, contraseña definida en `DASHBOARD_PASSWORD` en `.env`).
- **Seguridad TLS:** Caddy genera certificados TLS locales de confianza interna automáticamente.

---

### Entorno 2: Pruebas Móviles y Presentaciones (Cloudflare Quick Tunnel)
Pensado para demostraciones en vivo, evaluaciones con docentes o estudiantes que se conectan desde sus propios teléfonos móviles utilizando sus propios planes de datos o cualquier red Wi-Fi, sin requerir abrir puertos en el router, sin IP fija ni comprar un dominio.

- **Comando para levantar:**
  ```bash
  pnpm run tunnel
  ```
- **Consultar la URL pública activa:**
  ```bash
  pnpm run tunnel-url
  ```
  *Salida de ejemplo:* `https://relax-perth-powers-likes.trycloudflare.com`

- **Características Clave:**
  - **Cero Costo y Cero Dominio:** Se crea un túnel seguro temporal cifrado con la red de borde de Cloudflare.
  - **Soporte PWA y Cámara:** Al disponer de un certificado HTTPS público emitido por Cloudflare, los navegadores móviles permiten el acceso a la cámara en el escáner de pruebas (`/escaner`) y permiten instalar SmartEval como Progressive Web App (PWA).
  - **Auth Redirections Compatibles:** El comodín `ADDITIONAL_REDIRECT_URLS=https://*.trycloudflare.com/**` en `.env` garantiza que los flujos de inicio de sesión de Supabase Auth funcionen ante cualquier reinicio del túnel sin tener que modificar la configuración.
  - **Aislamiento de Studio:** Supabase Studio **permanece estrictamente local** en `https://studio.localhost`. El túnel público solo enruta al frontend y a los endpoints públicos de la API, manteniendo la consola de administración segura y privada en tu computadora.

---

### Entorno 3: Producción en Servidor con Dominio Propio
Pensado para el despliegue final en un servidor VPS o institucional con IP pública y un dominio registrado (por ejemplo `smarteval.utalca.cl`).

1. Configura tu dominio en el archivo `/.env`:
   ```env
   PROXY_DOMAIN=smarteval.utalca.cl
   STUDIO_DOMAIN=studio.smarteval.utalca.cl
   SUPABASE_PUBLIC_URL=https://smarteval.utalca.cl
   API_EXTERNAL_URL=https://smarteval.utalca.cl
   SITE_URL=https://smarteval.utalca.cl
   ```
2. Asegúrate de que los registros DNS (tipo A) apunten a la IP pública de tu servidor.
3. Inicia el sistema:
   ```bash
   pnpm run dev
   ```
4. Caddy obtendrá automáticamente certificados SSL válidos y gratuitos emitidos por Let's Encrypt y los renovará automáticamente.

---

## 3. Puesta en Marcha para Nuevos Administradores

Si descargas el código fuente desde cero en una nueva máquina, sigue estos tres simples pasos:

### Paso 1: Generación de Credenciales y Llaves Criptográficas
Ejecuta el asistente de inicialización:
```bash
pnpm run setup
```
> **Nota de Seguridad:** Si ya existe un archivo `.env`, este script nunca lo sobrescribirá. Para probar la generación en un archivo aislado de prueba puedes ejecutar:
> ```bash
> pnpm run setup -- --test
> ```

### Paso 2: Iniciar los Servicios en Docker
```bash
pnpm run dev
```
*(O `pnpm run tunnel` si vas a realizar pruebas públicas de inmediato).*

### Paso 3: Inicializar la Cuenta de Administrador
Una vez que el contenedor de base de datos (`db`) esté saludable, inicializa la cuenta maestra:
```bash
pnpm run init-admin
```

Esto ejecutará `backend/supabase/dev/init_admin.sql` creando el usuario administrador:
- **Correo:** `admin@smarteval.cl`
- **Contraseña Inicial:** `Admin1234!`
- **Rol:** `ADMIN`

---

## 4. Tabla de Comandos de Referencia

| Comando                  | Descripción                                                       |
| :----------------------- | :---------------------------------------------------------------- |
| `pnpm run setup`         | Genera el `.env` con llaves criptográficas seguras y contraseñas. |
| `pnpm run dev`           | Inicia todos los servicios en modo Local (`https://localhost`).   |
| `pnpm run tunnel`        | Inicia todos los servicios con el túnel público Cloudflare.       |
| `pnpm run tunnel-url`    | Muestra en pantalla la URL pública activa del túnel.              |
| `pnpm run init-admin`    | Configura o resetea la cuenta Administrador en PostgreSQL.        |
| `pnpm run down`          | Detiene y remueve todos los contenedores Docker.                  |
| `pnpm run logs`          | Sigue en tiempo real los logs de todos los servicios.             |
| `pnpm run logs:tunnel`   | Muestra los registros del conector Cloudflare Tunnel.             |
| `pnpm run logs:frontend` | Muestra los registros del servidor Astro SSR.                     |
| `pnpm run logs:caddy`    | Muestra los registros del proxy Caddy.                            |
