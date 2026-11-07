# Design: Arquitectura de Seguridad, Hardening y Remediación

## Context

A partir del diagnóstico exhaustivo realizado mediante Bandit, pip-audit, pnpm audit y el linter nativo de PostgreSQL/Supabase, se detectaron fallos de seguridad que comprometen la confidencialidad, integridad y disponibilidad del sistema en tres capas principales: base de datos (ausencia de RLS en tablas públicas y secuestro de `search_path`), backend de inferencia IA (vulnerabilidad XXE/Billion Laughs y librerías vulnerables) y frontend (RCE en el pipeline de optimización de imágenes AVIF de Astro).

Ver `proposal.md` para la justificación y `specs/` para los requerimientos normativos del comportamiento esperado.

---

## Goals / Non-Goals

### Goals
- **Blindaje Total de Datos (RLS):** Garantizar que el 100% de las tablas en el esquema `public` tengan `ENABLE ROW LEVEL SECURITY` activo con políticas restrictivas.
- **Inmunidad a Secuestro de Esquema (CWE-426):** Asegurar que todas las funciones con privilegios elevados (`SECURITY DEFINER`) ejecuten con `search_path` confinado.
- **Ingesta Segura de Archivos (Anti-XXE):** Neutralizar ataques de denegación de servicio por agotamiento de memoria (Billion Laughs) y exfiltración en parsers de documentos Office mediante `defusedxml`.
- **Cero CVEs Críticos o Altos en Dependencias:** Actualizar librerías de producción en frontend y backend eliminando vulnerabilidades conocidas.
- **Sincronización Transaccional:** Mantener sincronizados `backend/dev/migrations/021_security_hardening.sql`, `backend/dev/schema.sql` y `backend/dev/rls_policies.sql`.

### Non-Goals
- No se incorporan nuevas funcionalidades de negocio, vistas de usuario ni endpoints adicionales.
- No se modifican los esquemas pedagógicos de evaluación ni los selectores de renderizado matemático de KaTeX.
- No se altera la lógica interna de algoritmos de ranking (MMR) ni modelos de prompts de generación.

---

## Decisions

### 1. Modelo de Políticas RLS para Tablas Públicas Huérfanas

```mermaid
flowchart TD
    Client[Cliente / Petición Externa] --> Gateway[PostgREST / Supabase API]
    Gateway --> CheckRole{¿Rol de la Petición?}
    
    CheckRole -- "anon" --> DenyAnon["Bloqueo RLS (Deny All)\nRetorna vacío / 403"]
    CheckRole -- "service_role (Backend / BFF)" --> AllowService["Acceso Total Concedido\n(Bypass RLS controlado por servidor)"]
    CheckRole -- "authenticated (Usuario Normal)" --> CheckTable{¿Tabla consultada?}
    
    CheckTable -- "tabla_vector" --> CheckMembership["Validar pertenencia al curso del archivo\n(tabla_archivo -> evaluacion -> curso)"]
    CheckTable -- "tabla_configuracion" --> CheckAdmin["Validar si es Docente Autorizado / Admin\n(fn_es_docente_autorizado)"]
    CheckTable -- "tabla_registro" --> CheckAuditAdmin["Solo lectura para Administrador\n(Escritura solo vía service_role)"]
```

#### Racionalidad
- **`tabla_vector`**: Contiene el material sensible de los cursos (exámenes, pautas, resúmenes). Permitir acceso anónimo equivale a filtrar la propiedad intelectual docente. Se habilita RLS: lecturas para usuarios autenticados que pertenezcan al curso correspondiente (o administradores) y acceso total para `service_role` (utilizado por `ai-service`).
- **`tabla_configuracion`**: Guarda banderas críticas del sistema (como modelos LLM activos o parámetros de inferencia). Debe restringirse la lectura pública y permitir edición únicamente a administradores verificados.
- **`tabla_registro`**: Registra eventos técnicos y trazas de auditoría. La inserción desde contenedores se efectúa vía `service_role`; la consulta se restringe a administradores.

#### Alternativas Consideradas
- *Mover tablas a un esquema privado (ej: `app_private`)*: Requeriría reconfigurar permisos de PostgREST y esquemas de conexión de Supabase en múltiples servicios. La habilitación de RLS con políticas granulares resuelve el vector de exposición de forma estándar y declarativa sin quebrar compatibilidad.

---

### 2. Confinamiento de Entorno en Funciones `SECURITY DEFINER`

#### Solución Implementada
En PostgreSQL, una función `SECURITY DEFINER` se ejecuta con los privilegios de su creador (`postgres` / `supabase_admin`). Si un atacante manipula `search_path` o crea objetos temporales con el mismo nombre de tablas del sistema en un esquema accesible, puede provocar ejecución de código arbitrario con privilegios de superusuario.

Se inyecta la directiva explícita en la cabecera de las 4 funciones identificadas:
```sql
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$ ... $$;
```
Esto se aplica a:
1. `public.handle_new_user()`
2. `public.cambiar_dimension_embeddings(INTEGER)`
3. `public.fn_es_docente_autorizado(TEXT)`
4. `public.fn_asignar_archivo_destacado(UUID)`

---

### 3. Sustitución de Parsers XML Vulnerables en Ingesta de Documentos

```mermaid
flowchart LR
    Upload["Archivo Docente (.pptx / .xlsx)"] --> Storage["Supabase Storage"]
    Storage --> Backend["ai-service (ParserFactory)"]
    Backend --> Unzip["zipfile.ZipFile (Descompresión en memoria)"]
    
    subgraph Antiguo [Inseguro - Bandit B314]
        Unzip -.-> ET["xml.etree.ElementTree.fromstring()\n❌ Vulnerable a XXE y Billion Laughs"]
    end
    
    subgraph Nuevo [Blindado - DefusedXML]
        Unzip --> Defused["defusedxml.ElementTree.fromstring()\n✅ Rechaza DTDs externos y entidades recursivas"]
    end
    
    Defused --> Chunks["Extracción de Texto Seguro"]
```

#### Racionalidad
`defusedxml` es el paquete estándar avalado por la Python Security Response Team (PSRT) y OWASP para mitigar ataques de denegación de servicio por entidades recursivas y exfiltración de archivos del sistema operativo mediante entidades externas.

Modificaciones puntuales:
- [`ai-service/services/parsers/pptx_parser.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/parsers/pptx_parser.py): sustituir `import xml.etree.ElementTree as ET` por `import defusedxml.ElementTree as ET`.
- [`ai-service/services/parsers/xlsx_parser.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/parsers/xlsx_parser.py): sustituir `import xml.etree.ElementTree as ET` por `import defusedxml.ElementTree as ET`.
- [`ai-service/requirements.txt`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/requirements.txt): declarar `defusedxml>=0.7.1`.

---

### 4. Actualización de Dependencias Frontend y Backend (SCA)

#### Backend Python (`ai-service/requirements.txt`)
- `pypdf`: Actualizar de `6.19.0` a `6.21.4` (soluciona 18 CVEs de denegación de servicio y desbordamiento de búfer en parsing de PDFs corruptos).
- `pillow`: Actualizar de `12.3.0` a `13.0.0` (soluciona 39 CVEs de manipulación indebida de memoria en formatos de imagen antiguos).
- `defusedxml`: Agregar `defusedxml==0.7.1`.

#### Frontend (`frontend/package.json`): Transición a Astro 7.4 y PWA Nativa
Astro se actualizará a la última versión disponible (**Astro 7.4.7**), junto con su ecosistema oficial (`@astrojs/node` v11 y `@astrojs/react` v7). Para ejecutar esta actualización minimizando riesgos de incompatibilidad y acelerando el ciclo de build, se adopta la decisión arquitectónica de **desacoplar `@vite-pwa/astro` y adoptar PWA nativa**:

```mermaid
flowchart TD
    subgraph Arquitectura_Antigua [Astro 6 con Plugin Vite PWA]
        A1["@vite-pwa/astro"] --> A2["virtual:pwa-info / virtual:pwa-register"]
        A2 --> A3["astro:build:done hook\n(Demora +16s en build)"]
        A3 --> A4["Riesgo: Incompatibilidad con Vite 8 / Rolldown"]
    end

    subgraph Nueva_Arquitectura [Astro 7.4 con PWA Nativa]
        B1["public/manifest.webmanifest"] --> B2["Enlace estático en <head>"]
        B3["public/sw.js (Limpio, sin __WB_MANIFEST)"] --> B4["navigator.serviceWorker.register('/sw.js')"]
        B5["beforeinstallprompt nativo"] --> B6["PwaInstallBanner.tsx"]
        B7["Cero dependencias externas PWA"] --> B8["Compatibilidad 100% garantizada con Astro 7.4"]
    end
```

##### Factores Clave de la Actualización a Astro 7.4.7:
1. **Nuevo Compilador en Rust (`@astrojs/compiler`):**
   - *Mayor rendimiento:* Tiempos de transformación hasta 3x más rápidos.
   - *Regla estricta de HTML:* No tolera etiquetas HTML sin cerrar o atributos malformados en archivos `.astro`. Se realizará una revisión sintáctica de los componentes en `src/pages` y `src/layouts`.
   - *Colapso de espacios en blanco (JSX-style):* Los saltos de línea entre etiquetas inline no generan espacios visuales fantasma en el navegador.
2. **Motor Vite 8 con Rolldown:**
   - La eliminación de `@vite-pwa/astro` previene los fallos históricos de hooks internos de Vite durante el empaquetado.
   - Se mantiene intacto el fraccionamiento de librerías pesadas (`manualChunks` para `@react-pdf/renderer` y `pdfjs-dist`).
3. **PWA Nativa Libre de Dependencias:**
   - Se elimina `@vite-pwa/astro` y `vite-plugin-pwa` de `frontend/package.json`.
   - `sw.js` se aloja directamente en `frontend/public/sw.js` (eliminando el placeholder artificial `self.__WB_MANIFEST`), sirviendo directamente los eventos de Web Push (`push`, `notificationclick`) y la política online-only pass-through.
   - El manifiesto se declara estáticamente en `frontend/public/manifest.webmanifest`.
   - El registro en [`Layout.astro`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/layouts/Layout.astro) se efectúa mediante la API estándar `navigator.serviceWorker.register('/sw.js')`.
4. **Protección de KaTeX:**
   - Conforme a la regla mandatoria de `AGENTS.md`, la actualización no alterará ni modificará los estilos, selectores CSS ni el árbol de renderizado de KaTeX utilizado en los bloques de examen.
5. **Mitigación de Vulnerabilidades de Imagen:**
   - `astro>=7.4.7` resuelve la vulnerabilidad crítica de ejecución remota de código en procesamiento de AVIF (`GHSA-26w7-cxv4-gfx2`).
   - `sharp>=0.35.0` neutraliza los CVEs de corrupción de memoria en `libvips`.

---

## Risks / Trade-offs

| Riesgo | Probabilidad Original | Probabilidad Mitigada | Impacto | Estrategia de Mitigación |
| :--- | :--- | :--- | :--- | :--- |
| **Incompatibilidad de Vite PWA en Astro 7** | Alta | Nula | Alto | **Resuelto por diseño:** Migración a PWA nativa sin librerías externas ni plugins de Vite. |
| **Errores de parseo en compilador Rust por HTML malformado** | Media | Baja | Medio | Ejecución de `pnpm --dir frontend astro check` y validación estática de todas las plantillas `.astro`. |
| **Regresión en pruebas unitarias del frontend** | Baja | Muy Baja | Medio | Ejecución de la suite completa de Vitest (217 pruebas en 20 archivos) y actualización controlada de `pwa.test.ts`. |
| **Falsos positivos o denegación accidental en consultas a `tabla_vector`** | Baja | Muy Baja | Alto | Verificar que las llamadas del microservicio `ai-service` usen credenciales `service_role` (las cuales tienen bypass garantizado de RLS). |
| **Rendimiento al verificar membresía en RLS de `tabla_vector`** | Baja | Muy Baja | Medio | Diseñar políticas RLS eficientes indexando `ref_archivo` (ya presente como FK) y apoyándose en la relación con `tabla_archivo`. |
| **Regresiones en parsing de diapositivas o planillas complejas con `defusedxml`** | Muy Baja | Muy Baja | Medio | `defusedxml` mantiene paridad completa de API con la librería estándar, testeado contra suites existentes en `ai-service/tests/`. |

---

## Migration & Deployment Plan

1. **Paso 1: Aplicación de Migración de Base de Datos**
   - Ejecutar `pnpm run db:migrate` para desplegar `021_security_hardening.sql`.
   - Verificar sincronización en `schema.sql` y `rls_policies.sql`.
   - Ejecutar `pnpm run audit:db` para comprobar que los 7 hallazgos de base de datos se reduzcan a 0.
2. **Paso 2: Remediación de Código Python y Dependencias**
   - Instalar `defusedxml`, `pypdf>=6.21.4`, `pillow>=13.0.0`.
   - Ejecutar `pnpm run audit:python` y `pnpm run audit:pip` para comprobar 0 alertas de Bandit y pip-audit.
   - Ejecutar `pytest` en `ai-service` para confirmar que los parsers funcionan íntegramente.
3. **Paso 3: Remediación de Dependencias Frontend**
   - Actualizar librerías en `frontend/package.json` con `pnpm`.
   - Ejecutar `pnpm run audit:deps` y validar compilación limpia con `pnpm --dir frontend test` y `pnpm --dir frontend build`.
4. **Paso 4: Certificación Final**
   - Ejecutar `pnpm run audit` (debe concluir con ✅ PASS en todos los componentes).
