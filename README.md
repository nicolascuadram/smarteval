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

### 1. Clonar el repositorio y configurar el sistema
```bash
git clone https://github.com/nicolascuadram/smarteval.git
cd smarteval

# Configuración integral en un solo paso:
pnpm run setup
```
Este comando ejecuta automáticamente todo el proceso de inicialización:
1. Instala las dependencias del proyecto (`pnpm install`).
2. Genera los secretos criptográficos, llaves asimétricas y el archivo maestro `.env`.
3. Inicia los servicios base de PostgreSQL y microservicios de Supabase en Docker.
4. Aplica el esquema relacional completo (13 tablas, enums, triggers, pgvector), storage buckets y políticas RLS.
5. Crea la cuenta del Administrador por defecto:
   - **Correo:** `admin@smarteval.cl`
   - **Contraseña Inicial:** `Admin1234!`
   - **Rol:** `ADMIN`

### 2. Iniciar el entorno de trabajo
Una vez configurado el sistema, ejecuta directamente el entorno que necesites:

#### Opción A: Desarrollo Local con Tiempo Real (`localhost`)
Inicia el backend en Docker y levanta Astro dev de forma nativa con HMR (recarga en caliente al editar código):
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
*(Supabase Studio permanece siempre protegido y accesible localmente en `https://studio.localhost`).*

#### Opción C: Producción en Servidor
Compila la versión de producción y levanta los servicios optimizados en el puerto 443:
```bash
pnpm run prod
# (O también: pnpm run build)
```

---

## 🛠️ Comandos de Referencia

| Comando               | Acción                                                                  |
| :-------------------- | :---------------------------------------------------------------------- |
| `pnpm run setup`      | Configuración integral: instala dependencias, genera `.env`, levanta Docker e inicializa BD y Administrador. |
| `pnpm run dev`          | Inicia backend en Docker y Astro dev nativo en tiempo real (`http://localhost:4321`). |
| `pnpm run dev:backend`  | Inicia solo el backend en Docker (sin levantar frontend en Docker).                    |
| `pnpm run dev:frontend` | Inicia solo Astro dev en la carpeta `frontend/`.                                       |
| `pnpm run tunnel`     | Genera build fresca de producción y levanta con túnel Cloudflare.      |
| `pnpm run tunnel-url` | Muestra la URL activa del túnel de Cloudflare.                          |
| `pnpm run build`      | Genera build fresca de producción y levanta los servicios (Producción). |
| `pnpm run prod`       | Alias idéntico a `build` para entornos de producción.                  |
| `pnpm run db:init`    | Aplica o reaplica el esquema relacional, bucket de storage y políticas RLS. |
| `pnpm run db:reset`   | Reinicia la base de datos a estado limpio por defecto (elimina datos y recrea admin). |
| `pnpm run init-admin` | Crea o actualiza la cuenta del usuario Administrador.                   |
| `pnpm run down`       | Detiene y remueve todos los contenedores y túneles.                     |
| `pnpm run logs`       | Muestra los registros combinados en tiempo real.                        |

---

## 📖 Documentación Completa

Para conocer todos los detalles sobre la arquitectura de red interna Docker a 0ms, la configuración del proxy Caddy, el despliegue en servidores de producción y la resolución de problemas, consulta la [Guía de Despliegue](file:///GUIA_DESPLIEGUE.md).
