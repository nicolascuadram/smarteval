# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Docentes Universitarios (Universidad de Talca):** Profesores a cargo de cátedras y módulos académicos que diseñan certámenes, rúbricas analíticas, pautas de cotejo y guías. Requieren alta velocidad de edición, confianza en la compilación PDF y visibilidad sobre el acceso de sus alumnos.
- **Estudiantes de Pregrado y Postgrado:** Alumnos que rinden evaluaciones presenciales y necesitan acceder y descargar el material evaluativo oficial instantáneamente en el aula mediante escaneo de códigos QR o la PWA instalada, incluso en condiciones de conectividad saturada.
- **Ayudantes de Cátedra:** Docentes adjuntos con permisos delegados para supervisar cursos y gestionar material de apoyo.
- **Administradores del Sistema:** Coordinación académica e informática que gestiona la gobernanza, whitelist de docentes autorizados, auditoría institucional y métricas de adopción.

## Product Purpose

SmartEval optimiza la creación, distribución y administración de instrumentos de evaluación académica universitaria. Su propósito es eliminar la fricción operativa del traspaso de material en el aula y brindar soporte de autoría pedagógica con inteligencia artificial (RAG), garantizando rigor institucional, trazabilidad y fidelidad tipográfica de nivel imprenta.

## Positioning

SmartEval no es un LMS masivo y monolítico (como Canvas o Moodle) ni un mero repositorio de almacenamiento en la nube (como Google Drive). Es una plataforma vertical de alta precisión enfocada en el momento crítico de la evaluación:
- Distribución instantánea sin login engorroso vía códigos QR dinámicos optimizados para teléfonos móviles.
- Constructor visual de instrumentos con compilación vectorial determinista a PDF (`@react-pdf/renderer`).
- Autoría pedagógica aumentada mediante modelos LLM con arquitectura RAG anclada exclusivamente en los sílabos y bibliografía de la asignatura.

## Operating Context

- **Entorno de Aula Real:** Auditorios y salas de clases universitarias donde cientos de estudiantes intentan conectarse simultáneamente a redes Wi-Fi institucionales a menudo congestionadas.
- **Diversidad de Dispositivos:** Pantallas de escritorio para docentes en modo creación/gestión; smartphones y tablets de variadas gamas para estudiantes durante el escaneo y rendición.
- **Rigor Matemático y Científico:** Visualización e impresión indispensable de notación matemática, física y química mediante sintaxis LaTeX rigurosa (KaTeX).

## Capabilities and Constraints

- **PWA y Soporte Offline:** Arquitectura Progressive Web App con Service Worker para entrega y lectura resiliente de archivos sin conexión.
- **Escaneo QR Instantáneo:** Módulo embebido de captura de video con detección de códigos QR directamente en el navegador.
- **Compilador PDF Vectorial:** Renderizado Canvas en tiempo real (`pdfjs-dist`) y exportación a documento PDF reproducible e imprimible.
- **Autenticación Institucional Segura:** Restricción por dominio de correo (`@utalca.cl`, `@alumnos.utalca.cl`, `@smarteval.cl`), flujo OAuth con Azure AD y persistencia SSR.
- **Stack Tecnológico:** Frontend en Astro 5, React 19 y Tailwind CSS v4; Backend en FastAPI (Python 3.11+, Pydantic v2); Base de datos Supabase (PostgreSQL 15+ con RLS).
- **Restricción Operativa Innegociable:** Uso exclusivo de `pnpm` como gestor de dependencias en el ecosistema Node.js.

## Brand Commitments

- **Identidad Visual:** Azul Académico UTalca (`#004AC6`) como eje identitario, acompañado de fondos limpios y contrastes nítidos (`#F9F9FF`, `#111C2D`, `#434655`).
- **Tono y Voz:** Profesional, claro, académico, institucional y sobrio. Libre de tecnicismos innecesarios o lenguaje hiperbólico.
- **Rechazo a Patrones Saturados de IA:** Sin degradados violetas genéricos, sin tarjetas anidadas sin función, sin brillos artificiales ni tipografías de baja diferenciación.

## Evidence on Hand

- 11 especificaciones vivas completas en `openspec/specs/` documentando contratos de datos, invariantes y escenarios de uso:
  - `auth-access`, `academic-courses`, `evaluation-lifecycle`, `template-builder`, `ai-material-generation`, `ai-rag-service`, `qr-fast-access`, `file-management`, `notification-center`, `analytics-metrics`, `system-admin`.
- Código base frontend funcional y suites de pruebas en Vitest en `frontend/src/test/`.

## Product Principles

1. **Cero Fricción en el Aula:** El estudiante debe visualizar y descargar su material en menos de 3 segundos tras escanear el código QR.
2. **Precisión Académica y Tipográfica Inviolable:** Fórmulas matemáticas, tablas y diagramas deben presentarse con nitidez absoluta y proporciones idénticas en pantalla y papel.
3. **Restricción y Sobriedad Operativa:** La interfaz debe privilegiar la concentración, la legibilidad y la rapidez operativa por sobre el ornamento estético.
4. **Resiliencia Local:** Autoguardado inmutable de borradores en el cliente y tolerancia a caídas de red durante la sesión académica.

## Accessibility & Inclusion

- Cumplimiento estricto del estándar **WCAG 2.1 nivel AA**.
- Ratios de contraste de texto superiores a 4.5:1 para cuerpos regulares y 3:1 para encabezados y componentes interactivos, legibles en proyectores de aula y bajo luz solar directa en móviles.
- Áreas de interacción táctil (*touch targets*) de al menos 44×44px en vistas móviles y PWA.
- Navegación íntegra por teclado con anillos de foco visibles (`outline-primary outline-offset-2`).
