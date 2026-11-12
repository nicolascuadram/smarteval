# Tasks: Plan de Acción y Remediación de Seguridad

## 1. Hardening de Base de Datos y Supabase RLS

- [x] 1.1 Redactar la migración SQL incremental `backend/dev/migrations/021_security_hardening.sql` habilitando RLS en `tabla_vector`, `tabla_configuracion` y `tabla_registro`, y definiendo sus políticas restrictivas de acceso.
- [x] 1.2 Incorporar la directiva `SET search_path = public, pg_temp` en las 4 funciones `SECURITY DEFINER` (`handle_new_user`, `cambiar_dimension_embeddings`, `fn_es_docente_autorizado` y `fn_asignar_archivo_destacado`) dentro de la migración `021_security_hardening.sql`.
- [x] 1.3 Sincronizar de forma estricta los esquemas maestros `backend/dev/schema.sql` y `backend/dev/rls_policies.sql` para reflejar el estado consolidado de la base de datos (conforme a la regla mandatoria de `AGENTS.md`).
- [x] 1.4 Aplicar la migración en el contenedor activo ejecutando `pnpm run db:migrate` y verificar que el linter `pnpm run audit:db` reporte 0 hallazgos (PASS).

## 2. Hardening del Backend AI Service e Ingesta de Documentos

- [x] 2.1 Agregar `defusedxml>=0.7.1` y actualizar `pypdf>=6.21.4` y `pillow>=13.0.0` en `ai-service/requirements.txt` para mitigar CVEs conocidos.
- [x] 2.2 Reemplazar el uso inseguro de `xml.etree.ElementTree` por `defusedxml.ElementTree` en `ai-service/services/parsers/pptx_parser.py` para blindar la extracción de presentaciones contra ataques XXE y Billion Laughs.
- [x] 2.3 Reemplazar el uso inseguro de `xml.etree.ElementTree` por `defusedxml.ElementTree` en `ai-service/services/parsers/xlsx_parser.py` para blindar la extracción de hojas de cálculo contra ataques XXE y Billion Laughs.
- [x] 2.4 Ejecutar `pnpm run audit:python` y comprobar que Bandit reporte 0 vulnerabilidades de severidad media/alta en `ai-service`.
- [x] 2.5 Ejecutar `pnpm run audit:pip` y validar la resolución de los 57 CVEs en dependencias Python.
- [x] 2.6 Ejecutar la suite de pruebas del backend con `pytest` en `ai-service` garantizando que no existan regresiones en la indexación de archivos ni generación con IA.

## 3. Hardening de Frontend, Transición a PWA Nativa y Actualización a Astro 7.4

- [x] 3.1 Migrar la PWA a implementación nativa: crear `frontend/public/manifest.webmanifest`, trasladar `sw.js` a `frontend/public/sw.js` eliminando el placeholder artificial `self.__WB_MANIFEST`, actualizar `Layout.astro` para usar la API estándar `navigator.serviceWorker.register('/sw.js')` y remover `@vite-pwa/astro` y `vite-plugin-pwa` de `astro.config.mjs` y `frontend/package.json`.
- [x] 3.2 Actualizar las aserciones de `frontend/src/test/pwa.test.ts` para verificar la existencia y validez del manifiesto estático en `public/` y los manejadores nativos del Service Worker (`fetch`, `push`, `notificationclick`).
- [x] 3.3 Actualizar `astro` a la versión `^7.4.7` y sus paquetes oficiales (`@astrojs/node` a `^11.1.11`, `@astrojs/react` a `^7.1.4`, `sharp` a `>=0.35.0`) en `frontend/package.json` utilizando exclusivamente `pnpm`.
- [x] 3.4 Ejecutar el comprobador estático `pnpm --dir frontend astro check` para certificar que todas las plantillas `.astro` cumplan con la sintaxis estricta del nuevo compilador en Rust sin errores de etiquetas ni atributos.
- [x] 3.5 Ejecutar la suite completa de pruebas unitarias y de componentes con `pnpm --dir frontend test` (Vitest, 217 tests) verificando cero regresiones en lógica y componentes React.
- [x] 3.6 Compilar el bundle de producción con `pnpm --dir frontend build` verificando la eliminación de la latencia del hook de Vite PWA y la integridad de los artefactos en `frontend/dist`.
- [x] 3.7 Ejecutar `pnpm run audit:deps` en el frontend comprobando la resolución definitiva del RCE de Astro (GHSA-26w7-cxv4-gfx2) y las vulnerabilidades de memoria en `sharp`.

## 4. Certificación Integral y Verificación

- [x] 4.1 Ejecutar el orquestador consolidado `pnpm run audit` confirmando que los 5 chequeos (Base de Datos, Secretos, Bandit Python, pip-audit y pnpm audit) resulten en estado PASS.
- [x] 4.2 Ejecutar la validación de especificaciones de OpenSpec mediante `pnpm openspec validate system-security-hardening` para certificar la integridad de los artefactos.

## Workflow follow-up

- Archivar el cambio mediante `pnpm openspec archive system-security-hardening` tras la aprobación y verificación técnica de todas las fases.
- Actualizar el reporte maestro de entrega de producto para certificar SmartEval en producción.
