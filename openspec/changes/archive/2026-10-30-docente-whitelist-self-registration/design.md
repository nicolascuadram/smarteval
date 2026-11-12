# Design: Autorregistro Docente con Lista Blanca Institucional

## Context

Actualmente en SmartEval:
- Los estudiantes se autorregistran con correo `@alumnos.utalca.cl`.
- Los docentes eran creados manualmente por el administrador mediante `AdminService.createDocente` y el endpoint `/api/admin/docentes.ts`, exigiendo ingresar una contraseña arbitraria.
- El trigger `handle_new_user()` en PostgreSQL asigna automáticamente rol `DOCENTE` a cualquier correo `@utalca.cl` que ingrese a `auth.users`, sin verificar autorización previa.

El nuevo modelo traslada el control a una **lista blanca de autorización previa** (`tabla_docente_autorizado`). El administrador solo autoriza correos `@utalca.cl`. Los docentes se registran autónomamente (definiendo su contraseña o mediante OAuth institucional) y pueden recuperar su contraseña por correo electrónico.

```mermaid
flowchart TD
    subgraph Admin ["Panel Administrador (/admin/docentes)"]
        A1["Admin ingresa correo @utalca.cl"] --> A2["API POST /api/admin/docentes"]
        A2 --> A3[("tabla_docente_autorizado\n(correo, nombre)")]
    end

    subgraph Registro ["Flujo de Registro Docente (AuthForm / OAuth)"]
        B1["Docente ingresa correo @utalca.cl"] --> B2{"¿Está en lista blanca?\nfn_es_docente_autorizado"}
        B2 -- No --> B3["Bloqueo inmediato con mensaje orientativo"]
        B2 -- Sí --> B4["Crea cuenta con contraseña propia\no inicia sesión con Microsoft"]
        B4 --> B5["Trigger PostgreSQL handle_new_user()"]
        B5 --> B6["Asigna rol DOCENTE en tabla_usuario"]
        B6 --> B7["Redirección a /docente/cursos tras confirmación"]
    end

    subgraph Recuperacion ["Restablecimiento de Contraseña"]
        C1["Docente solicita recuperación"] --> C2["Supabase Auth resetPasswordForEmail"]
        C2 --> C3["Docente recibe correo con token"]
        C3 --> C4["ResetPasswordForm actualiza contraseña"]
        C4 --> C5["Inicio de sesión con nueva credencial"]
    end
```

---

## Goals / Non-Goals

**Goals:**
- Crear la tabla `tabla_docente_autorizado` para persistir la lista blanca de correos docentes `@utalca.cl`.
- Proteger el registro y creación de cuentas en PostgreSQL con una función `SECURITY DEFINER` (`fn_es_docente_autorizado`) y trigger en `auth.users`.
- Permitir que el docente elija su propia contraseña al registrarse en `AuthForm.tsx` o ingrese directamente con Microsoft OAuth.
- Eliminar la necesidad de que el administrador ingrese o conozca contraseñas de docentes.
- Mostrar el estado del docente en el panel del administrador: `Registrado` (cuenta activa) vs `Pendiente de registro` (autorizado en lista blanca pero aún no registrado).
- Adaptar `ConfirmEmailView.tsx` para redirigir dinámicamente según el rol (`/docente/cursos` para docentes).
- Validar el flujo de recuperación de contraseña para docentes mediante pruebas automatizadas.

**Non-Goals:**
- No se modifica el flujo de estudiantes (`@alumnos.utalca.cl`), que siguen registrándose de forma pública.
- No se altera la relación de docentes con sus asignaturas (`tabla_curso`); se mantiene la regla de que no se puede eliminar un docente que posea cursos activos.

---

## Decisions

### 1. Validación en Dos Capas (Frontend/API + Trigger PostgreSQL)
- **Decisión:** Validar la lista blanca tanto en el cliente/API (`fn_es_docente_autorizado`) para feedback inmediato, como dentro de `handle_new_user()` en PostgreSQL para evitar registros no autorizados directos contra Supabase Auth.
- **Razón:** Proporciona una experiencia de usuario rápida y clara ante correos no autorizados, y al mismo tiempo garantiza integridad y seguridad estricta a nivel de base de datos.

### 2. Tabla de Autorización vs. Modificar `tabla_usuario`
- **Decisión:** Crear una tabla independiente `tabla_docente_autorizado` en lugar de crear registros vacíos en `tabla_usuario`.
- **Razón:** En `tabla_usuario`, la clave primaria `id` es el UUID del usuario generado por Supabase Auth. Como el docente aún no se ha registrado, no existe dicho UUID. Separar la lista blanca mantiene la integridad referencial y desacopla la autorización del perfil de cuenta.

### 3. Modelo Unificado en Vista de Administración
- **Decisión:** En `/admin/docentes`, el endpoint `GET` combinará `tabla_docente_autorizado` con `tabla_usuario`.
- **Razón:** El administrador podrá visualizar de un vistazo tanto a los profesores que ya están operando con cursos como a aquellos que fueron habilitados pero aún no han completado su registro.

---

## Contratos de Interfaces y Esquemas

### PostgreSQL DDL (`backend/dev/schema.sql`)
```sql
CREATE TABLE IF NOT EXISTS public.tabla_docente_autorizado (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    correo VARCHAR(255) NOT NULL UNIQUE,
    nombre VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    ref_autorizado_por UUID REFERENCES public.tabla_usuario(id),
    CONSTRAINT chk_correo_docente_utalca CHECK (correo LIKE '%@utalca.cl')
);

CREATE OR REPLACE FUNCTION public.fn_es_docente_autorizado(p_correo TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.tabla_docente_autorizado 
        WHERE LOWER(TRIM(correo)) = LOWER(TRIM(p_correo))
    ) OR EXISTS (
        SELECT 1 FROM public.tabla_usuario 
        WHERE LOWER(TRIM(correo)) = LOWER(TRIM(p_correo)) AND rol IN ('DOCENTE', 'ADMIN')
    );
END;
$$;
```

### TypeScript DTO (`frontend/src/services/access/AdminService.ts`)
```typescript
export interface DocenteItem {
    id: string;
    correo: string;
    nombre_completo: string;
    registrado: boolean;
    cursos_count: number;
    created_at: string;
}
```

---

## Risks / Trade-offs

- **[Riesgo]** Intento de inicio de sesión OAuth por un docente `@utalca.cl` no autorizado.
  - **Mitigación:** En `handle_new_user()` y en `AuthCallbackView.tsx`, si el correo no está en `tabla_docente_autorizado`, se aborta la sesión inmediatamente y se muestra una pantalla explicativa de acceso denegado.
- **[Riesgo]** Docente autorizado que cambia o recupera su contraseña.
  - **Mitigación:** El flujo de `resetPasswordForEmail` funciona de forma nativa para cualquier usuario registrado en Supabase Auth, manteniendo la verificación del correo institucional en `AuthService.resetPassword`.
