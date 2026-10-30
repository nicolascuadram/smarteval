# Design: Ingesta Resiliente de Nóminas Estudiantiles mediante Archivos CSV

## Context

Actualmente, el modal `AddStudentsModal.tsx` permite únicamente el ingreso manual o pegado de correos electrónicos en un área de texto plano. Aunque `StudentAccessService.addAuthorizedEmails` ya implementa la inserción en lote con desduplicación en base de datos, los docentes que administran cursos masivos suelen recibir nóminas de secretaría o sistemas universitarios en formato CSV con estructuras heterogéneas (separadores dispares como comas, puntos y comas o tabulaciones; columnas extras de RUT, nombres, teléfonos o notas; y encabezados no estandarizados).

Para resolver esto sin imponer al docente la necesidad de editar o limpiar previamente su archivo, se implementa una estrategia de extracción agnóstica basada en expresiones regulares ejecutada directamente en el navegador del cliente.

---

## Goals / Non-Goals

**Goals:**
- Implementar en `StudentAccessService` una función utilitaria pura `extractStudentEmailsFromText(rawText: string): string[]` que escanee el texto completo buscando todas las coincidencias del patrón de correo estudiantil `@alumnos.utalca.cl`.
- Proveer en `AddStudentsModal.tsx` una interfaz intuitiva con dos modalidades de ingreso mediante pestañas:
  1. **Archivo CSV / Lista:** Zona de carga con soporte para arrastrar y soltar (*drag and drop*), selector de archivos locales (`.csv`, `.txt`), lectura instantánea con la API `FileReader` / `File.text()` y panel de previsualización con conteo de correos detectados.
  2. **Texto Manual:** El área de texto clásica existente para ingreso rápido por teclado.
- Mantener la desduplicación automática y la compatibilidad con `StudentAccessService.addAuthorizedEmails` y `tabla_control_acceso`.
- Presentar al docente un resumen cuantitativo tras la importación (`X` nuevos agregados, `Y` preexistentes omitidos).

**Non-Goals:**
- No se requiere almacenar los archivos CSV físicamente en Supabase Storage ni en el backend; el procesamiento se realiza íntegramente en la memoria del navegador.
- No se modifican las tablas ni políticas RLS de PostgreSQL, ya que `tabla_control_acceso` y la función `fn_es_titular_o_admin_curso` son completamente idóneas para esta operación.
- No se admiten correos con dominios ajenos a `@alumnos.utalca.cl` durante la importación estudiantil.

---

## Decisions

### 1. Extracción Basada en Expresiones Regulares vs. Parseador CSV Estructurado (PapaParse / csv-parser)
- **Decisión:** Emplear una expresión regular global insensible a mayúsculas:
  ```typescript
  const STUDENT_EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@alumnos\.utalca\.cl/gi;
  ```
- **Razón:** Los parseadores CSV tradicionales asumen delimitadores fijos (ej. coma o punto y coma) y consistencia en el número de columnas por fila. Cuando un docente exporta desde Excel con configuración regional chilena (delimitado por `;`) o copia tablas con tabulaciones, un parseador rígido suele fallar. El escaneo con regex opera a nivel de flujo de caracteres, extrayendo los correos válidos independientemente de si el archivo usa comas, comillas, punto y coma o espacios.
- **Alternativas consideradas:**
  - *Mapeador de columnas interactivas:* Pedir al usuario seleccionar "¿Cuál columna contiene los correos?". Se descartó por añadir fricción cognitiva innecesaria cuando el dominio `@alumnos.utalca.cl` ya es un discriminador semántico único e inequívoco.

### 2. Procesamiento Cliente (Client-Side) vs. Endpoint API Backend
- **Decisión:** Realizar la lectura del archivo y la extracción de correos en el componente React cliente mediante la API estándar de JavaScript `file.text()`.
- **Razón:** Los archivos CSV de nóminas típicamente pesan menos de 500 KB (incluso para cursos de 500+ estudiantes). Procesar en cliente reduce la latencia a 0 ms, no satura los límites de tamaño de peticiones en Astro/FastAPI y permite mostrar inmediatamente la vista previa de los correos antes de ejecutar la llamada a la base de datos.

### 3. Experiencia de Usuario en `AddStudentsModal`
- **Decisión:** Incorporar un selector de pestañas dentro de `AddStudentsModal`:
  - **Pestaña 1: "Subir Archivo CSV" (activa por defecto):** Dropzone con indicador visual de arrastre, botón para examinar archivos, detalles del archivo seleccionado (nombre, tamaño) y lista de chips con los primeros correos detectados.
  - **Pestaña 2: "Ingreso Manual":** Textarea existente.
- **Razón:** Consolida en un único modal todas las opciones de enrolamiento sin alterar la ergonomía visual ni los botones de navegación de `StudentAccessManager`.

---

## Diagrama de Flujo de Importación

```mermaid
flowchart TD
    A["Docente selecciona/arrastra archivo .csv o .txt"] --> B["Lectura en navegador vía File.text()"]
    B --> C["StudentAccessService.extractStudentEmailsFromText()"]
    C --> D["Regex match: /[a-zA-Z0-9._%+-]+@alumnos\.utalca\.cl/gi"]
    D --> E["Normalización toLowerCase() y Set de-duplication"]
    E --> F{"¿Correos detectados > 0?"}
    F -- "No" --> G["Alerta: No se encontraron correos @alumnos.utalca.cl en el archivo"]
    F -- "Sí" --> H["Mostrar vista previa: Conteo y lista de alumnos detectados"]
    H --> I["Docente presiona 'Autorizar X Estudiantes'"]
    I --> J["StudentAccessService.addAuthorizedEmails(courseId, emails)"]
    J --> K["Inserción en lote en tabla_control_acceso ignorando duplicados"]
    K --> L["Feedback interactivo: X agregados, Y ya registrados"]
    L --> M["Refresco automático de la nómina del curso"]
```

---

## Contratos de Interfaces y Métodos

### `StudentAccessService.ts`
```typescript
export class StudentAccessService {
    /**
     * Extrae de forma agnóstica todos los correos institucionales de estudiantes
     * (@alumnos.utalca.cl) desde cualquier texto plano o contenido de archivo CSV.
     */
    static extractStudentEmailsFromText(rawText: string): string[] {
        if (!rawText || typeof rawText !== 'string') return [];
        const regex = /[a-zA-Z0-9._%+-]+@alumnos\.utalca\.cl/gi;
        const matches = rawText.match(regex);
        if (!matches) return [];
        
        const uniqueEmails = new Set(matches.map((m) => m.trim().toLowerCase()));
        return Array.from(uniqueEmails);
    }
}
```

---

## Risks / Trade-offs

- **[Riesgo]** Archivos codificados en ISO-8859-1 (Latin-1 / ANSI común en Excel antiguo) con caracteres especiales en nombres.
  - **Mitigación:** La expresión regular solo inspecciona la secuencia alfanumérica y los puntos del correo electrónico (`usuario.apellido@alumnos.utalca.cl`), por lo que tildes o caracteres corruptos en columnas de nombres adyacentes no impiden la correcta extracción del correo.
- **[Riesgo]** Archivos de texto masivos con miles de líneas.
  - **Mitigación:** La regex opera en $O(N)$ sobre el string en memoria, tomando menos de 15 ms para textos de 10.000 líneas.
- **[Riesgo]** Correos con mayúsculas o espacios accidentales antes de la coma.
  - **Mitigación:** Cada coincidencia extraída pasa por `.trim().toLowerCase()` y se deduplica mediante `Set<string>`.
