# Spec Delta: template-builder

## MODIFIED Requirements

### Requirement: Manipulación Polimórfica de Bloques en el Lienzo
El sistema DEBE (SHALL) permitir añadir, editar, clonar, reordenar y eliminar bloques de cualquiera de los 11 tipos soportados manteniendo la inmutabilidad del estado, incluyendo la personalización de campos de identificación formal del estudiante.

#### Scenario: Reordenamiento vertical de un bloque
- **WHEN** el usuario presiona el control de subir o bajar en un bloque específico
- **THEN** la lista de bloques intercambia la posición del elemento sin alterar sus identificadores internos ni su contenido.

#### Scenario: Inserción de salto de página forzado
- **WHEN** el docente activa la opción `salto_pagina_antes` en un bloque de pregunta o rúbrica
- **THEN** el compilador PDF fuerza el inicio de una nueva página antes de renderizar dicho bloque.

#### Scenario: Configuración de campo de matrícula en bloque de estudiante
- **WHEN** el docente activa la opción `mostrar_matricula` en el bloque `DATOS_ESTUDIANTE`
- **THEN** el bloque actualiza su payload a `{ mostrar_matricula: true }` y el compilador/renderizador PDF dibuja la línea formal de Matrícula en el recuadro formal del examen.
