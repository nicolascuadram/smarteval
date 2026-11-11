# Infraestructura del Sistema — SmartEval

Este documento detalla la estructura de contenedores Docker, la red interna a 0ms, la configuración de proxy Caddy con Magic DNS (`sslip.io`), los servidores SMTP universales, la integración con Microsoft Entra ID y los entornos de ejecución del proyecto **SmartEval**.

---

## 1. Estructura General y Red Interna

El sistema SmartEval consolida tanto el Frontend (Astro SSR + React) como el Backend (Supabase Self-Hosted) bajo una misma red interna de Docker (`smarteval-network`), gestionada por un proxy inverso **Caddy**:

```
                              INTERNET / CLIENTES
                                       │
            ┌──────────────────────────┴──────────────────────────┐
            ▼                                                     ▼
    [Desarrollo Local]                                   [Pruebas Públicas]
   https://localhost                                https://*.trycloudflare.com
   https://localhost:8443                                         │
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

### Principales Ventajas:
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
  - Supabase Studio: `https://studio.localhost` o `https://localhost:8443` (Credenciales: usuario `smartadmin`, contraseña en `DASHBOARD_PASSWORD` en `.env`).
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
  - **Aislamiento de Studio:** Supabase Studio **permanece estrictamente local** en `https://studio.localhost` o `https://localhost:8443`. El túnel solo enruta al frontend y endpoints públicos.

---

### Entorno 3: Producción en Servidor (Dominio Propio o Magic DNS con Caddy)
Pensado para el despliegue final en un servidor VPS institucional, máquina virtual en la nube o servidor dedicado en infraestructura universitaria. SmartEval soporta dos modalidades de producción con terminación HTTPS automática:

#### Modalidad A: Con Dominio Propio o Institucional (ej. `smarteval.utalca.cl`)
1. Ejecuta el setup indicando tu dominio:
   ```bash
   pnpm run setup -- --domain smarteval.utalca.cl
   ```
2. Configura los registros DNS en tu panel DNS institucional:
   - `smarteval.utalca.cl` ➔ IP pública de tu servidor
   - *(Opcional)* `studio.smarteval.utalca.cl` (CNAME hacia `smarteval.utalca.cl`) para acceso directo en puerto 443 sin abrir puertos adicionales.
   - *(Alternativa)* Acceso por puerto seguro en `https://smarteval.utalca.cl:8443` si habilitas el puerto `8443` en el firewall de tu servidor.
3. Caddy obtendrá automáticamente certificados SSL válidos y gratuitos emitidos por Let's Encrypt o ZeroSSL.

#### Modalidad B: Despliegue Inmediato con Magic DNS (`<ip>.sslip.io`)
Si dispones de un servidor o VPS con dirección IP pública pero aún no cuentas con un dominio asignado por el departamento de TI, puedes utilizar **Magic DNS**:
```bash
# Ejemplo con la IP pública de tu servidor (ej: 203.0.113.10):
pnpm run setup -- --ip 203.0.113.10
```
- **Cómo opera Magic DNS:** El servicio público `sslip.io` resuelve automáticamente cualquier subdominio con patrón `*.<ip>.sslip.io` hacia esa misma dirección IP.
- **Acceso Web Principal:** `https://203.0.113.10.sslip.io`
- **Acceso a Supabase Studio:** `https://studio.203.0.113.10.sslip.io` (en puerto 443 estándar, sin requerir abrir puertos adicionales en el firewall de la nube) o `https://203.0.113.10.sslip.io:8443`.
- **Certificados SSL Automáticos:** Caddy solicita y renueva certificados TLS válidos de Let's Encrypt para `*.sslip.io`, habilitando HTTPS real, instalación de PWA y permisos de cámara sin coste ni configuración de DNS previa.

---

## 3. Servidor de Correo SMTP Universal

SmartEval utiliza Supabase Auth (GoTrue) para la recuperación de contraseñas, invitaciones de docentes y validación de casillas de administradores. El sistema es agnóstico y soporta cualquier servidor SMTP estándar.

### Tabla Comparativa de Proveedores

| Proveedor                     | Cuota Gratuita         |     Requiere Dominio Propio     | Protocolo / Puerto Recomendado | Caso de Uso Ideal                                   |
| :---------------------------- | :--------------------- | :-----------------------------: | :----------------------------: | :-------------------------------------------------- |
| **Brevo Relay** (Por defecto) | 300 correos/día        |   No (solo validar remitente)   |     SMTP / 587 (STARTTLS)      | Entornos de producción estándar y pruebas sin costo |
| **Resend**                    | 3.000 correos/mes      | Sí (requiere registro DKIM/SPF) |     SMTP / 465 (SSL) o 587     | Infraestructura institucional con dominio propio    |
| **Gmail App Password**        | Límites estándar Gmail |   No (usa cuenta @gmail.com)    |     SMTP / 587 (STARTTLS)      | Laboratorios y desarrollo ágil sin configurar DNS   |

### Ejemplos de Configuración en `.env`

#### Opción 1: Brevo Relay (Recomendado por defecto)
```env
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=tu-usuario-o-login-de-brevo
SMTP_PASS=tu-clave-maestra-smtp-de-brevo
SMTP_ADMIN_EMAIL=tu-correo-verificado-en-brevo@gmail.com
SMTP_SENDER_NAME="SmartEval"
```

#### Opción 2: Resend
```env
SMTP_HOST=smtp.resend.com
SMTP_PORT=465
SMTP_USER=resend
SMTP_PASS=re_123456789_tu_api_key_aqui
SMTP_ADMIN_EMAIL=notificaciones@smarteval.utalca.cl
SMTP_SENDER_NAME="SmartEval"
```

#### Opción 3: Gmail con Contraseña de Aplicación
*(Requiere activar la Verificación en 2 Pasos en Google -> Seguridad -> Contraseñas de aplicaciones)*
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=tu-cuenta@gmail.com
SMTP_PASS=xxxx-xxxx-xxxx-xxxx  # 16 caracteres generados por Google
SMTP_ADMIN_EMAIL=tu-cuenta@gmail.com
SMTP_SENDER_NAME="SmartEval"
```

---

## 4. Autenticación Institucional con Microsoft Entra ID (Azure AD)

SmartEval incorpora autenticación unificada (Single Sign-On / SSO) para la comunidad universitaria de la Universidad de Talca (`@utalca.cl`).

### Principio de Desacoplamiento de la Nube
El inicio de sesión institucional con Microsoft Entra ID opera como un proveedor de identidad federado estándar (OAuth 2.0 / OpenID Connect). **Es 100% independiente del entorno de alojamiento:**
- Puedes alojar SmartEval en un servidor físico local, en una máquina virtual de laboratorio, en un VPS comercial (Hetzner, Linode, AWS) o en la infraestructura de la universidad.
- Lo único requerido es registrar la aplicación en el portal de Microsoft Entra ID y configurar la **URI de Redirección** correspondiente a tu dominio público:
  ```
  https://<PROXY_DOMAIN>/auth/v1/callback
  ```
- En `.env`:
  ```env
  AZURE_CLIENT_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
  AZURE_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
  ```

---

## 5. Puesta en Marcha para Nuevos Administradores (Flujo Completo)

Al clonar el proyecto desde cero en un servidor o estación de trabajo, el procedimiento consta de cuatro pasos secuenciales:

### Paso 1: Inicialización de la Infraestructura (`setup`)
Ejecuta el asistente inicial según tu entorno:
```bash
# Desarrollo local:
pnpm run setup

# Servidor con IP pública (Magic DNS automático):
pnpm run setup -- --ip 192.168.1.100

# Servidor con dominio institucional:
pnpm run setup -- --domain smarteval.utalca.cl
```
Este paso instala dependencias, genera llaves criptográficas (JWT, JWKS ES256, VAPID Web Push), crea el archivo `.env` maestro, inicia contenedores base en Docker y aplica el esquema relacional de 13 tablas, almacenamiento y políticas RLS.

### Paso 2: Configuración de Variables Externas en `.env`
Edita tu archivo `.env` (`nano .env`):
1. **`ADMIN_EMAIL`:** Ingresa la dirección de correo del administrador del sistema.
2. **Servidor SMTP:** Configura las credenciales de tu proveedor (Brevo, Resend o Gmail).
3. **Microsoft Entra ID:** Ingresa `AZURE_CLIENT_ID` y `AZURE_SECRET` para SSO @utalca.cl.
4. **Inteligencia Artificial:** Ingresa `OPENROUTER_API_KEY` para el microservicio FastAPI.

### Paso 3: Aprovisionar Cuenta Administrador (`init-admin`)
Con las variables definidas, aprovisiona la cuenta de administrador:
```bash
pnpm run init-admin
```
- El script genera en pantalla una **contraseña provisoria criptográfica aleatoria de 16 caracteres**.
- **Flujo de Onboarding en 2 Pasos:** Al iniciar sesión por primera vez con estas credenciales, la plataforma restringe el acceso al panel y guía al administrador por una ruta de activación obligatoria:
  1. **Validación de Casilla:** El sistema despacha un enlace seguro vía correo electrónico mediante el servidor SMTP configurado.
  2. **Definición de Contraseña:** El administrador establece su credencial definitiva de al menos 12 caracteres cumpliendo los 5 estándares de robustez (mayúsculas, minúsculas, dígitos y símbolos).

### Paso 4: Iniciar la Plataforma
Inicia el entorno deseado:
- **Producción:** `pnpm run prod` (compilación optimizada y puesta en marcha HTTPS).
- **Desarrollo:** `pnpm run dev` (recarga rápida en caliente en `http://localhost:4321`).
- **Pruebas Móviles:** `pnpm run tunnel` (túnel público temporal de Cloudflare).

---

## 6. Tabla de Comandos de Referencia

| Comando                  | Descripción                                                                               |
| :----------------------- | :---------------------------------------------------------------------------------------- |
| `pnpm run setup`         | Genera `.env` con secretos, inicia Docker y crea el esquema. Soporta `--domain` e `--ip`. |
| `pnpm run dev`           | Inicia backend en Docker y Astro dev nativo en tiempo real (`http://localhost:4321`).     |
| `pnpm run dev:backend`   | Inicia solo los servicios de backend en Docker sin levantar frontend.                     |
| `pnpm run dev:frontend`  | Inicia solo Astro dev en la carpeta `frontend/`.                                          |
| `pnpm run tunnel`        | Compila la versión fresca de producción e inicia con el túnel público Cloudflare.         |
| `pnpm run tunnel-url`    | Muestra en pantalla la URL pública activa del túnel.                                      |
| `pnpm run build`         | Compila la versión fresca de producción y levanta los servicios (Producción).             |
| `pnpm run prod`          | Alias idéntico a `build` para entornos de producción.                                     |
| `pnpm run init-admin`    | Crea la cuenta de Administrador con contraseña aleatoria y onboarding seguro.             |
| `pnpm run db:init`       | Reaplica esquemas, almacenamiento y políticas RLS.                                        |
| `pnpm run db:reset`      | Reinicia la base de datos a estado limpio.                                                |
| `pnpm run down`          | Detiene y remueve todos los contenedores Docker y túneles limpiamente.                    |
| `pnpm run logs`          | Sigue en tiempo real los logs de todos los servicios.                                     |
| `pnpm run logs:tunnel`   | Muestra los registros del conector Cloudflare Tunnel.                                     |
| `pnpm run logs:frontend` | Muestra los registros del servidor Astro SSR.                                             |
| `pnpm run logs:caddy`    | Muestra los registros del proxy Caddy.                                                    |
