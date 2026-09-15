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

### Entorno 1: Desarrollo Local con Tiempo Real (`localhost`)
Pensado para programar activamente en el equipo del desarrollador con recarga en caliente instantánea (Hot Module Replacement / HMR).
- **Comando único:**
  ```bash
  pnpm run dev
  ```
- **Cómo funciona:**
  1. Inicia en segundo plano los servicios de backend en Docker (PostgreSQL, Supabase Kong, Auth, Storage, Studio y Caddy).
  2. Kong expone el puerto `8000` en tu máquina para que el frontend local se comunique directamente.
  3. Ejecuta de forma nativa `pnpm run dev` en la carpeta `frontend/`, abriendo el servidor de desarrollo de Astro (`http://localhost:4321`) con Vite HMR instantáneo.
- **Acceso:**
  - Frontend: `http://localhost:4321`
  - Supabase Studio: `https://studio.localhost` (Credenciales: usuario `smartadmin`, contraseña en `DASHBOARD_PASSWORD` en `.env`).
- **Alternativa por terminales separadas:**
  - Si prefieres dejar Docker encendido y abrir Astro por tu cuenta:
    ```bash
    pnpm run dev:backend   # Enciende Docker y apaga el frontend empaquetado
    pnpm run dev:frontend  # Corre Astro dev en frontend/
    ```

---

### Entorno 2: Pruebas Móviles y Presentaciones (Cloudflare Quick Tunnel)
Pensado para demostraciones en vivo y evaluaciones controladas donde usuarios se conectan desde sus teléfonos móviles (cámara para escáner y PWA) sin abrir puertos ni tener dominio.

- **Comando para compilar y levantar:**
  ```bash
  pnpm run tunnel
  ```
  *(Genera primero una build de producción limpia y luego levanta los servicios junto al túnel).*
- **Consultar la URL pública activa:**
  ```bash
  pnpm run tunnel-url
  ```
  *Salida de ejemplo:* `https://ringtone-orientation-officially-looked.trycloudflare.com`

- **Características Clave:**
  - **Build de Producción Automática:** Compila la aplicación Astro SSR antes de levantar para asegurar máximo rendimiento y estabilidad.
  - **Cero Costo y Cero Dominio:** Túnel temporal seguro cifrado por Cloudflare Edge.
  - **Soporte PWA y Cámara:** HTTPS público que habilita permisos de cámara (`/escaner`) e instalación PWA en cualquier red móvil.
  - **Aislamiento de Studio:** Supabase Studio **permanece estrictamente local** en `https://studio.localhost`. El túnel solo enruta al frontend y endpoints públicos.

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
3. Compila la versión de producción e inicia los servicios:
   ```bash
   pnpm run build
   # (O también: pnpm run prod)
   ```
4. Caddy obtendrá automáticamente certificados SSL válidos y gratuitos emitidos por Let's Encrypt y los renovará de forma desatendida.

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

| Comando                  | Descripción                                                                          |
| :----------------------- | :----------------------------------------------------------------------------------- |
| `pnpm run setup`         | Genera el `.env` con llaves criptográficas seguras y contraseñas.                    |
| `pnpm run dev`           | Inicia backend en Docker y Astro dev nativo en tiempo real (`http://localhost:4321`).|
| `pnpm run dev:backend`   | Inicia solo los servicios de backend en Docker sin levantar frontend.                 |
| `pnpm run dev:frontend`  | Inicia solo Astro dev en la carpeta `frontend/`.                                      |
| `pnpm run tunnel`        | Compila la versión fresca de producción e inicia con el túnel público Cloudflare.    |
| `pnpm run tunnel-url`    | Muestra en pantalla la URL pública activa del túnel.                                 |
| `pnpm run build`         | Compila la versión fresca de producción y levanta los servicios (Producción).         |
| `pnpm run prod`          | Alias idéntico a `build` para entornos de producción.                                |
| `pnpm run init-admin`    | Configura o resetea la cuenta Administrador en PostgreSQL.                           |
| `pnpm run down`          | Detiene y remueve todos los contenedores Docker y túneles limpiamente.               |
| `pnpm run logs`          | Sigue en tiempo real los logs de todos los servicios.                                |
| `pnpm run logs:tunnel`   | Muestra los registros del conector Cloudflare Tunnel.                                |
| `pnpm run logs:frontend` | Muestra los registros del servidor Astro SSR.                                        |
| `pnpm run logs:caddy`    | Muestra los registros del proxy Caddy.                                               |
