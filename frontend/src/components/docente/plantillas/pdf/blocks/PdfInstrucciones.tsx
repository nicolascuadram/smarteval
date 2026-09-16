import React from 'react';
import { View, Text } from '@react-pdf/renderer';
import type { InstruccionesPayload } from '../../../../../types/template.types';
import { pdfStyles } from '../pdfStyles';

interface PdfInstruccionesProps {
    contenido: InstruccionesPayload;
    breakPage?: boolean;
}

export const PdfInstrucciones: React.FC<PdfInstruccionesProps> = ({ contenido, breakPage }) => {
    return (
        <View break={breakPage} style={pdfStyles.instructionsContainer}>
            {contenido.items.map((item, idx) => (
                <View key={idx} style={pdfStyles.instructionItem}>
                    <Text style={pdfStyles.bullet}>•</Text>
                    <Text style={pdfStyles.instructionText}>{item}</Text>
                </View>
            ))}
            {contenido.mostrar_alerta_copia && contenido.texto_alerta_copia && (
                <Text style={pdfStyles.alertCopia}>{contenido.texto_alerta_copia}</Text>
            )}
        </View>
    );
};
