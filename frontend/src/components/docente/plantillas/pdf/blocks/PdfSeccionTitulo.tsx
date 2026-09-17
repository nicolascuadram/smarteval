import React from 'react';
import { View, Text } from '@react-pdf/renderer';
import type { SeccionTituloPayload } from '../../../../../types/template.types';
import { pdfStyles } from '../pdfStyles';

interface PdfSeccionTituloProps {
    contenido: SeccionTituloPayload;
    breakPage?: boolean;
}

export const PdfSeccionTitulo: React.FC<PdfSeccionTituloProps> = ({ contenido, breakPage }) => {
    return (
        <View break={breakPage} style={pdfStyles.sectionContainer}>
            <Text style={pdfStyles.sectionTitle}>
                {contenido.numero_seccion ? `${contenido.numero_seccion}. ` : ''}{contenido.titulo}
                {contenido.puntaje_seccion ? ` (${contenido.puntaje_seccion})` : ''}
            </Text>
            {contenido.descripcion && <Text style={pdfStyles.sectionDesc}>{contenido.descripcion}</Text>}
        </View>
    );
};
