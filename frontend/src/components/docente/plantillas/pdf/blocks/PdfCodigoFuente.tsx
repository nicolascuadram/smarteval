import React from 'react';
import { View, Text } from '@react-pdf/renderer';
import type { CodigoFuentePayload } from '../../../../../types/template.types';
import { pdfStyles } from '../pdfStyles';

interface PdfCodigoFuenteProps {
    contenido: CodigoFuentePayload;
    breakPage?: boolean;
}

export const PdfCodigoFuente: React.FC<PdfCodigoFuenteProps> = ({ contenido, breakPage }) => {
    return (
        <View break={breakPage} style={pdfStyles.codeContainer} wrap={false}>
            {contenido.titulo_archivo && <Text style={pdfStyles.codeTitle}>{contenido.titulo_archivo}</Text>}
            <Text style={pdfStyles.codeText}>{contenido.codigo}</Text>
        </View>
    );
};
