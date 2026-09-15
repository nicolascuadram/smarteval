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
> - [Docker Desktop](https://www.docker.com/products/docker-desktop/) (con Docker Compose v2)
> - [Node.js](https://nodejs.org/) (>= 22)
> - [pnpm](https://pnpm.io/) (>= 10)

### 1. Clonar el repositorio y configurar variables
```bash
git clone https://github.com/nicolascuadram/smarteval.git
cd smarteval

# Generar automáticamente llaves criptográficas y contraseñas:
pnpm run setup
```

### 2. Iniciar los servicios

#### Opción A: Desarrollo Local con Tiempo Real (`localhost`)
Inicia el backend en Docker y levanta Astro dev de forma nativa con HMR:
```bash
pnpm run dev
```
- **Aplicación Frontend:** [http://localhost:4321](http://localhost:4321)
- **Supabase Studio:** [https://studio.localhost](https://studio.localhost)

#### Opción B: Pruebas Móviles y Presentaciones (Túnel Cloudflare)
Compila una build fresca de producción e inicia el túnel público temporal:
```bash
pnpm run tunnel

# Ver la URL pública generada:
pnpm run tunnel-url
```
*(Supabase Studio permanece siempre aislado y protegido en tu equipo en `https://studio.localhost`).*

#### Opción C: Producción en Servidor
Compila la versión de producción y levanta los servicios con tu dominio:
```bash
pnpm run build
# (O también: pnpm run prod)
```

### 3. Crear el Administrador Inicial
Con los contenedores en marcha, inicializa la cuenta del Administrador en la base de datos:
```bash
pnpm run init-admin
```
- **Correo:** `admin@smarteval.cl`
- **Contraseña Inicial:** `Admin1234!`
- **Rol:** `ADMIN`

---

## 🛠️ Comandos de Referencia

| Comando               | Acción                                                                  |
| :-------------------- | :---------------------------------------------------------------------- |
| `pnpm run setup`      | Genera el `.env` con secretos criptográficos de Supabase.               |
| `pnpm run dev`          | Inicia backend en Docker y Astro dev nativo en tiempo real (`http://localhost:4321`). |
| `pnpm run dev:backend`  | Inicia solo el backend en Docker (sin levantar frontend en Docker).                    |
| `pnpm run dev:frontend` | Inicia solo Astro dev en la carpeta `frontend/`.                                       |
| `pnpm run tunnel`     | Genera build fresca de producción y levanta con túnel Cloudflare.      |
| `pnpm run tunnel-url` | Muestra la URL activa del túnel de Cloudflare.                          |
| `pnpm run build`      | Genera build fresca de producción y levanta los servicios (Producción). |
| `pnpm run prod`       | Alias idéntico a `build` para entornos de producción.                  |
| `pnpm run init-admin` | Crea o actualiza la cuenta del usuario Administrador.                   |
| `pnpm run down`       | Detiene y remueve todos los contenedores y túneles.                     |
| `pnpm run logs`       | Muestra los registros combinados en tiempo real.                        |

---

## 📖 Documentación Completa

Para conocer todos los detalles sobre la arquitectura de red interna Docker a 0ms, la configuración del proxy Caddy, el despliegue en servidores de producción y la resolución de problemas, consulta la [Guía de Despliegue](file:///GUIA_DESPLIEGUE.md).
