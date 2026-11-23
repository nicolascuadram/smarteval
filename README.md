# SmartEval — Plataforma de Gestión y Distribución de Material Académico

SmartEval es una plataforma web para la gestión y distribución de documentos e instrumentos de evaluaciones académicas.

---

## 🚀 Arquitectura Tecnológica

- **Frontend:** [Astro](https://astro.build/) SSR + [React](https://react.dev/) + TailwindCSS.
- **Backend:** [Supabase Self-Hosted](https://supabase.com/docs/guides/self-hosting) en Docker (PostgreSQL 17, GoTrue Auth, PostgREST, Storage API, Realtime, Supavisor, Kong API Gateway y Studio).
- **Ingress & TLS:** [Caddy 2](https://caddyserver.com/) con terminación HTTPS automática y enrutamiento inteligente.
- **Túnel de Pruebas Móviles:** [Cloudflare Quick Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/) para pruebas públicas seguras con cero configuración de puertos o dominios.

---

## ⚡ Inicio Rápido (Quickstart)

> **Requisitos Previos:**
> - [Docker Desktop](https://www.docker.com/products/docker-desktop/) (con Docker Compose v2).
> - [Node.js](https://nodejs.org/) (>= 22).
> - [pnpm](https://pnpm.io/) (>= 10).

> **Servicios Externos Requeridos:**
> - [Registro de Aplicación en Azure](https://portal.azure.com/) (Para autenticación con Microsoft Entra ID).
> - [Servidor de correo SMTP](https://www.brevo.com/) (Por ejemplo Brevo).
> - [API Key de OpenRouter](https://openrouter.ai/) (Para el acceso a modelos de IA).


### 1. Configuración Recomendada de Máquina Virtual

- Se recomiendan 2 vCPUs, 4 GB de RAM, y 40 GB de almacenamiento.
- Se recomienda Sistema Operativo Linux, los comandos de esta guía son para Ubuntu.
- Se deben habilitar los puertos o permitir el trafico para: HTTP (80) y HTTPS (443).
- Opcionalmente se puede habilitar el puerto 8443 para acceder a Supabase Studio, este sirve como alternativa si tu dominio no permite utilizar el subdominio "studio.".

```bash
# Crear Swap de 4 GB
sudo fallocate -l 4G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# Actualizar repositorios
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git build-essential
```

### 2. Instalación de Docker, Node y pnpm

```bash
# Instalar Docker Engine
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER

# Instalar Node.js 22 y pnpm
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pnpm

# Aplicar grupo docker a la sesión actual
newgrp docker
```

### 3. Inicialización y Despliegue de Infraestructura
Clona el repositorio y ejecuta el asistente interactivo:
```bash
git clone https://github.com/nicolascuadram/smarteval.git
cd smarteval

# Configuración estándar local:
pnpm run setup

# O con dominio institucional / propio:
pnpm run setup -- --domain nombre-del-dominio.cl

# O si vas a desplegar en servidor mediante IP pública (Magic DNS automático):
pnpm run setup -- --ip 123.456.7.89

# Puedes obtener la IP con el comando:
curl -4 ifconfig.me

# O simplemente ejecutar 
pnpm run setup -- --ip $(curl -4 -s ifconfig.me)
```
Este comando ejecuta automáticamente todo el proceso de inicialización:
1. Instala las dependencias del proyecto (`pnpm install`).
2. Genera los secretos criptográficos (JWT, JWKS ES256, VAPID Web Push, contraseñas) y el archivo unificado `.env`.
3. Inicia los servicios base de PostgreSQL y microservicios de Supabase en Docker.
4. Aplica el esquema relacional completo (13 tablas, enums, triggers, pgvector), storage buckets y políticas RLS.

### 4. Configurar Variables Externas en `.env`
Abre el archivo maestro `.env` recién generado y completa las credenciales externas:
- **`ADMIN_EMAIL`:** Correo del administrador inicial (ej: `tu-correo@utalca.cl` o `admin@smarteval.cl`).
- **Servidor SMTP:** Configura tu proveedor de correo (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_ADMIN_EMAIL`) para permitir recuperación y confirmación de cuentas.
- **Microsoft Entra ID:** Credenciales institucionales (`AZURE_CLIENT_ID`, `AZURE_SECRET`) para habilitar SSO @utalca.cl independientemente de la nube.
- **Inteligencia Artificial:** `OPENROUTER_API_KEY` para las capacidades LLM del microservicio FastAPI.

### 5. Aprovisionar Cuenta Administrador
Una vez configurado tu correo en `.env`, aprovisiona la cuenta del administrador:
```bash
pnpm run init-admin
```
Este script genera una **contraseña provisoria criptográfica aleatoria de 16 caracteres** mostrada en consola.
Al iniciar sesión por primera vez con estas credenciales, el sistema activará automáticamente el **Onboarding en 2 Pasos**:
1. **Validación de correo:** Despacho de un enlace seguro a tu correo vía SMTP.
2. **Establecimiento de contraseña definitiva:** Creación de una credencial segura de al menos 12 caracteres cumpliendo los 5 estándares de robustez.

### 6. Iniciar el Entorno de Trabajo
Una vez creada la cuenta de administrador, ejecuta directamente el entorno que necesites:

#### Opción A: Desarrollo Local con Tiempo Real (`localhost`)
Inicia el backend en Docker y levanta Astro dev de forma nativa con HMR (recarga en caliente al editar código):
```bash
pnpm run dev
```
- **Aplicación Frontend:** [http://localhost:4321](http://localhost:4321)
- **Supabase Studio:** [https://studio.localhost](https://studio.localhost) o [https://localhost:8443](https://localhost:8443)

#### Opción B: Pruebas Móviles y Presentaciones (Túnel Cloudflare)
Compila una build fresca de producción e inicia el túnel público temporal:
```bash
pnpm run tunnel

# Ver la URL pública generada:
pnpm run tunnel-url
```
*(Supabase Studio permanece siempre protegido y accesible localmente en `https://studio.localhost` o `https://localhost:8443`).*

#### Opción C: Producción en Servidor
Compila la versión de producción y levanta los servicios optimizados en los puertos 80/443 con HTTPS automático:
```bash
pnpm run prod
# (O también: pnpm run build)
```

---

## 🛠️ Comandos de Referencia

| Comando                 | Acción                                                                                                                          |
| :---------------------- | :------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm run setup`        | Configuración integral: instala dependencias, genera `.env`, levanta Docker e inicializa BD. Soporta flags `--domain` y `--ip`. |
| `pnpm run dev`          | Inicia backend en Docker y Astro dev nativo en tiempo real (`http://localhost:4321`).                                           |
| `pnpm run dev:backend`  | Inicia solo el backend en Docker (sin levantar frontend en Docker).                                                             |
| `pnpm run dev:frontend` | Inicia solo Astro dev en la carpeta `frontend/`.                                                                                |
| `pnpm run tunnel`       | Genera build fresca de producción y levanta con túnel Cloudflare.                                                               |
| `pnpm run tunnel-url`   | Muestra la URL activa del túnel de Cloudflare.                                                                                  |
| `pnpm run build`        | Genera build fresca de producción y levanta los servicios (Producción).                                                         |
| `pnpm run prod`         | Alias idéntico a `build` para entornos de producción.                                                                           |
| `pnpm run db:init`      | Aplica o reaplica el esquema relacional, bucket de storage y políticas RLS.                                                     |
| `pnpm run db:reset`     | Reinicia la base de datos a estado limpio por defecto (elimina datos y reestructura tablas).                                    |
| `pnpm run init-admin`   | Aprovisiona la cuenta Administrador con contraseña aleatoria y flujo de onboarding.                                             |
| `pnpm run down`         | Detiene y remueve todos los contenedores y túneles.                                                                             |
| `pnpm run logs`         | Muestra los registros combinados en tiempo real.                                                                                |

---

## 📖 Documentación detallada de Infraestructura

Para conocer todos los detalles sobre la estructura de red interna Docker, la configuración del proxy Caddy (con soporte Magic DNS `sslip.io`), la integración de servidores SMTP universales, autenticación institucional Microsoft Entra ID y comandos operativos avanzados, consulta el documento `INFRAESTRUCTURA.md`.
