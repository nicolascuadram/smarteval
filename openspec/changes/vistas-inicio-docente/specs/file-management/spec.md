# Spec Delta: file-management

## ADDED Requirements

### Requirement: Archivos Destacados y Unicidad de Materiales Oficiales
El sistema DEBE (SHALL) permitir a los gestores marcar exactamente un archivo de tipo `DOCUMENTO` y un archivo de tipo `INSTRUMENTO` como destacados (`es_destacado = true`) por evaluación, garantizando la unicidad a nivel de persistencia.

#### Scenario: Asignación de Documento Oficial Destacado
- **WHEN** un docente marca un archivo de tipo `DOCUMENTO` como destacado en una evaluación que ya contaba con otro documento destacado
- **THEN** el sistema actualiza la designación convirtiendo al nuevo archivo en el destacado oficial y removiendo la marca de destacado del anterior.

#### Scenario: Asignación de Instrumento Oficial Destacado
- **WHEN** un docente marca un archivo de tipo `INSTRUMENTO` (rúbrica o pauta) como destacado
- **THEN** el sistema registra `es_destacado = true` para dicho instrumento asegurando que no coexista otro instrumento destacado en la misma evaluación.

#### Scenario: Deselección de archivo destacado
- **WHEN** un docente remueve la condición de destacado de un archivo
- **THEN** el sistema actualiza `es_destacado = false`, quedando la posición oficial de dicho tipo vacante hasta una nueva designación.

### Requirement: Hero Cards Pedagógicas en Vista Estudiantil
El sistema DEBE (SHALL) organizar la vista pública del repositorio de evaluación `/e/[id]` priorizando los dos materiales oficiales destacados en tarjetas Hero superiores antes del listado de materiales complementarios.

#### Scenario: Visualización jerárquica de materiales oficiales y de apoyo
- **WHEN** un estudiante ingresa al repositorio `/e/[id]` de una evaluación visible
- **THEN** el sistema despliega en primer orden dos Hero Cards destacadas para el Documento Oficial y el Instrumento Oficial, ubicando los archivos complementarios y de apoyo en una sección inferior separada.
