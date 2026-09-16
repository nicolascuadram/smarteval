import React from 'react';
import { View, Text } from '@react-pdf/renderer';
import type { TextoLibrePayload } from '../../../../../types/template.types';

interface PdfTextoLibreProps {
    contenido: TextoLibrePayload;
    breakPage?: boolean;
}

export const PdfTextoLibre: React.FC<PdfTextoLibreProps> = ({ contenido, breakPage }) => {
    return (
        <View break={breakPage} style={{ marginVertical: 6 }}>
            <Text style={{ fontSize: 9.5, color: '#1E293B', lineHeight: 1.4 }}>{contenido.contenido}</Text>
        </View>
    );
};
