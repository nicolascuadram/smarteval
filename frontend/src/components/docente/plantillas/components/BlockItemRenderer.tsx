import React from 'react';
import type { BloqueDocumento } from '../../../../types/template.types';
import { EncabezadoBloque } from '../bloques/EncabezadoBloque';
import { DatosEstudianteBloque } from '../bloques/DatosEstudianteBloque';
import { MetadatosActividadBloque } from '../bloques/MetadatosActividadBloque';
import { InstruccionesBloque } from '../bloques/InstruccionesBloque';
import { SeccionTituloBloque } from '../bloques/SeccionTituloBloque';
import { ItemPreguntaBloque } from '../bloques/ItemPreguntaBloque';
import { CodigoFuenteBloque } from '../bloques/CodigoFuenteBloque';
import { ImagenFiguraBloque } from '../bloques/ImagenFiguraBloque';
import { MatrizRubricaBloque } from '../bloques/MatrizRubricaBloque';
import { TablaListaCotejoBloque } from '../bloques/TablaListaCotejoBloque';
import { TextoLibreBloque } from '../bloques/TextoLibreBloque';

interface BlockItemRendererProps {
    bloque: BloqueDocumento;
    index: number;
    totalBloques: number;
    onUpdate: (index: number, updated: any) => void;
    onMoveUp: (index: number) => void;
    onMoveDown: (index: number) => void;
    onDuplicate: (index: number) => void;
    onDelete: (index: number) => void;
    onTogglePageBreak: (index: number) => void;
}

export const BlockItemRenderer: React.FC<BlockItemRendererProps> = ({
    bloque,
    index,
    totalBloques,
    onUpdate,
    onMoveUp,
    onMoveDown,
    onDuplicate,
    onDelete,
    onTogglePageBreak,
}) => {
    const commonProps = {
        saltoPagina: !!bloque.salto_pagina_antes,
        canMoveUp: index > 0,
        canMoveDown: index < totalBloques - 1,
        onMoveUp: () => onMoveUp(index),
        onMoveDown: () => onMoveDown(index),
        onDuplicate: () => onDuplicate(index),
        onDelete: () => onDelete(index),
        onTogglePageBreak: () => onTogglePageBreak(index),
    };

    switch (bloque.tipo) {
        case 'ENCABEZADO_INSTITUCIONAL':
            return (
                <EncabezadoBloque
                    key={bloque.id}
                    contenido={bloque.contenido}
                    onChange={(updated) => onUpdate(index, updated)}
                    {...commonProps}
                />
            );

        case 'DATOS_ESTUDIANTE':
            return (
                <DatosEstudianteBloque
                    key={bloque.id}
                    contenido={bloque.contenido}
                    onChange={(updated) => onUpdate(index, updated)}
                    {...commonProps}
                />
            );

        case 'METADATOS_ACTIVIDAD':
            return (
                <MetadatosActividadBloque
                    key={bloque.id}
                    contenido={bloque.contenido}
                    onChange={(updated) => onUpdate(index, updated)}
                    {...commonProps}
                />
            );

        case 'INSTRUCCIONES_GENERALES':
            return (
                <InstruccionesBloque
                    key={bloque.id}
                    contenido={bloque.contenido}
                    onChange={(updated) => onUpdate(index, updated)}
                    {...commonProps}
                />
            );

        case 'SECCION_TITULO':
            return (
                <SeccionTituloBloque
                    key={bloque.id}
                    contenido={bloque.contenido}
                    onChange={(updated) => onUpdate(index, updated)}
                    {...commonProps}
                />
            );

        case 'ITEM_PREGUNTA':
            return (
                <ItemPreguntaBloque
                    key={bloque.id}
                    contenido={bloque.contenido}
                    onChange={(updated) => onUpdate(index, updated)}
                    {...commonProps}
                />
            );

        case 'CODIGO_FUENTE':
            return (
                <CodigoFuenteBloque
                    key={bloque.id}
                    contenido={bloque.contenido}
                    onChange={(updated) => onUpdate(index, updated)}
                    {...commonProps}
                />
            );

        case 'IMAGEN_FIGURA':
            return (
                <ImagenFiguraBloque
                    key={bloque.id}
                    contenido={bloque.contenido}
                    onChange={(updated) => onUpdate(index, updated)}
                    {...commonProps}
                />
            );

        case 'MATRIZ_RUBRICA':
            return (
                <MatrizRubricaBloque
                    key={bloque.id}
                    contenido={bloque.contenido}
                    onChange={(updated) => onUpdate(index, updated)}
                    {...commonProps}
                />
            );

        case 'TABLA_LISTA_COTEJO':
            return (
                <TablaListaCotejoBloque
                    key={bloque.id}
                    contenido={bloque.contenido}
                    onChange={(updated) => onUpdate(index, updated)}
                    {...commonProps}
                />
            );

        case 'TEXTO_LIBRE':
            return (
                <TextoLibreBloque
                    key={bloque.id}
                    contenido={bloque.contenido}
                    onChange={(updated) => onUpdate(index, updated)}
                    {...commonProps}
                />
            );

        default:
            return null;
    }
};
