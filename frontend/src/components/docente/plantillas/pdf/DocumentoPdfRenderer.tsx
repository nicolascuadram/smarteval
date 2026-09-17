import React from 'react';
import { Document, Page, Text } from '@react-pdf/renderer';
import type { DocumentoPlantillaJSON, BloqueDocumento } from '../../../../types/template.types';
import { pdfStyles } from './pdfStyles';
import {
    PdfEncabezado,
    PdfDatosEstudiante,
    PdfMetadatosActividad,
    PdfInstrucciones,
    PdfSeccionTitulo,
    PdfItemPregunta,
    PdfCodigoFuente,
    PdfImagenFigura,
    PdfMatrizRubrica,
    PdfTablaCotejo,
    PdfTextoLibre,
} from './blocks';

interface DocumentoPdfRendererProps {
    data: DocumentoPlantillaJSON;
}

export const DocumentoPdfRenderer: React.FC<DocumentoPdfRendererProps> = ({ data }) => {
    const isCompact = data.configuracion_global?.margenes === 'COMPACTO';
    const pageStyle = isCompact ? pdfStyles.pageCompact : pdfStyles.page;

    const renderBloque = (bloque: BloqueDocumento) => {
        const breakPage = !!bloque.salto_pagina_antes;

        switch (bloque.tipo) {
            case 'ENCABEZADO_INSTITUCIONAL':
                return <PdfEncabezado key={bloque.id} contenido={bloque.contenido} breakPage={breakPage} />;

            case 'DATOS_ESTUDIANTE':
                return <PdfDatosEstudiante key={bloque.id} contenido={bloque.contenido} breakPage={breakPage} />;

            case 'METADATOS_ACTIVIDAD':
                return <PdfMetadatosActividad key={bloque.id} contenido={bloque.contenido} breakPage={breakPage} />;

            case 'INSTRUCCIONES_GENERALES':
                return <PdfInstrucciones key={bloque.id} contenido={bloque.contenido} breakPage={breakPage} />;

            case 'SECCION_TITULO':
                return <PdfSeccionTitulo key={bloque.id} contenido={bloque.contenido} breakPage={breakPage} />;

            case 'ITEM_PREGUNTA':
                return <PdfItemPregunta key={bloque.id} contenido={bloque.contenido} breakPage={breakPage} />;

            case 'CODIGO_FUENTE':
                return <PdfCodigoFuente key={bloque.id} contenido={bloque.contenido} breakPage={breakPage} />;

            case 'IMAGEN_FIGURA':
                return <PdfImagenFigura key={bloque.id} contenido={bloque.contenido} breakPage={breakPage} />;

            case 'MATRIZ_RUBRICA':
                return <PdfMatrizRubrica key={bloque.id} contenido={bloque.contenido} breakPage={breakPage} />;

            case 'TABLA_LISTA_COTEJO':
                return <PdfTablaCotejo key={bloque.id} contenido={bloque.contenido} breakPage={breakPage} />;

            case 'TEXTO_LIBRE':
                return <PdfTextoLibre key={bloque.id} contenido={bloque.contenido} breakPage={breakPage} />;

            default:
                return null;
        }
    };

    return (
        <Document title={data.titulo_documento} author="SmartEval">
            <Page size={data.configuracion_global?.tamano_hoja || 'A4'} style={pageStyle}>
                {data.bloques.map(renderBloque)}

                {/* Numeración automática de páginas */}
                {data.configuracion_global?.mostrar_numeracion_pagina && (
                    <Text
                        style={pdfStyles.pageFooter}
                        render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`}
                        fixed
                    />
                )}
            </Page>
        </Document>
    );
};
