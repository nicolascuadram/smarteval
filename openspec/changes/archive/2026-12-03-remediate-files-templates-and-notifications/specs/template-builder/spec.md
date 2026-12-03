## MODIFIED Requirements

### Requirement: Compilación y Persistencia Atómica a PDF Vectorial
El sistema DEBE (SHALL) garantizar la atomicidad en el guardado de la plantilla, sincronizando el archivo binario PDF y su copia `_raw.pdf` en el bucket privado con el árbol JSON en la base de datos tanto en creación (`INSERT`) como en actualización (`UPDATE`).

#### Scenario: Guardado exitoso de instrumento
- **WHEN** el docente confirma el guardado del documento
- **THEN** se compila el PDF vectorial, se suben las rutas activa y `_raw.pdf` al bucket `material-evaluaciones`, se actualiza o inserta `tabla_archivo.datos_plantilla` y se limpia el borrador local.

#### Scenario: Fallo en actualización o subida de plantilla con rollback completo
- **WHEN** `TemplateService.saveTemplateDocument` falla al subir el PDF activo tras haber subido `_raw.pdf`, o falla la operación `INSERT` o `UPDATE` en `tabla_archivo`
- **THEN** el servicio ejecuta `remove([storagePath, rawStoragePath])` sobre el bucket `material-evaluaciones` y propaga una excepción descriptiva sin dejar binarios huérfanos.

### Requirement: Manipulación Polimórfica de Bloques en el Lienzo
El sistema DEBE (SHALL) permitir añadir, editar, clonar, reordenar y eliminar bloques de cualquiera de los 11 tipos soportados manteniendo la inmutabilidad del estado, con esquemas de payload limpios de campos obsoletos (`mostrar_firma` eliminado de `DatosEstudiantePayload`, preservando `mostrar_firma_evaluador` en `TablaListaCotejoPayload`).

#### Scenario: Reordenamiento vertical de un bloque
- **WHEN** el usuario presiona el control de subir o bajar en un bloque específico
- **THEN** la lista de bloques intercambia la posición del elemento sin alterar sus identificadores internos ni su contenido.

#### Scenario: Inserción de salto de página forzado
- **WHEN** el docente activa la opción `salto_pagina_antes` en un bloque de pregunta o rúbrica
- **THEN** el compilador PDF fuerza el inicio de una nueva página antes de renderizar dicho bloque.

#### Scenario: Configuración de campo de matrícula en bloque de estudiante
- **WHEN** el docente activa la opción `mostrar_matricula` en el bloque `DATOS_ESTUDIANTE`
- **THEN** el bloque actualiza su payload a `{ mostrar_matricula: true }` y el compilador/renderizador PDF dibuja la línea formal de Matrícula en el recuadro formal del examen.

#### Scenario: Creación o inserción de bloque Datos del Estudiante sin campo muerto
- **WHEN** se inicializa un preset en `templatePresets.ts` o se inserta un bloque `DATOS_ESTUDIANTE` desde `AddBlockMenu.tsx`
- **THEN** el payload generado cumple con `DatosEstudiantePayload` sin incluir la propiedad obsoleta `mostrar_firma`.

#### Scenario: Preservación de firma del evaluador en Lista de Cotejo
- **WHEN** se crea o edita un bloque `TABLA_LISTA_COTEJO`
- **THEN** el payload conserva la propiedad `mostrar_firma_evaluador` y su comportamiento de renderizado en PDF.

## ADDED Requirements

### Requirement: Higiene de Props en Cabecera del Editor
El componente `TemplateHeader.tsx` y su contenedor `TemplateEditor.tsx` DEBEN (SHALL) mantener una interfaz de props estrictamente vinculada a controles activos, sin declarar ni pasar props muertas (`isEvaluationDoc`, `onGenerateInstrument`).

#### Scenario: Renderizado de TemplateHeader sin props muertas
- **WHEN** `TemplateEditor.tsx` renderiza `TemplateHeader`
- **THEN** únicamente transmite las props utilizadas por el componente de cabecera sin `isEvaluationDoc` ni `onGenerateInstrument`.
