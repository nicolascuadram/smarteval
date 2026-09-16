import React from 'react';
import { View, Text, Image } from '@react-pdf/renderer';
import type { ImagenFiguraPayload } from '../../../../../types/template.types';
import { pdfStyles } from '../pdfStyles';

interface PdfImagenFiguraProps {
    contenido: ImagenFiguraPayload;
    breakPage?: boolean;
}

export const PdfImagenFigura: React.FC<PdfImagenFiguraProps> = ({ contenido, breakPage }) => {
    if (!contenido.url) return null;

    return (
        <View break={breakPage} style={pdfStyles.imageContainer} wrap={false}>
            <Image
                src={contenido.url}
                style={{
                    width: `${contenido.ancho_porcentaje || 80}%`,
                    maxHeight: 220,
                    objectFit: 'contain',
                }}
            />
            {contenido.epigrafe && <Text style={pdfStyles.imageEpigrafe}>{contenido.epigrafe}</Text>}
        </View>
    );
};
