import React from 'react';
import { View, Text } from '@react-pdf/renderer';
import type { MetadatosActividadPayload } from '../../../../../types/template.types';
import { pdfStyles } from '../pdfStyles';

interface PdfMetadatosActividadProps {
    contenido: MetadatosActividadPayload;
    breakPage?: boolean;
}

export const PdfMetadatosActividad: React.FC<PdfMetadatosActividadProps> = ({ contenido, breakPage }) => {
    return (
        <View break={breakPage} style={pdfStyles.activityMetaContainer}>
            {contenido.objetivo && (
                <View style={pdfStyles.activityMetaRow}>
                    <Text style={pdfStyles.activityMetaKey}>Objetivo:</Text>
                    <Text style={pdfStyles.activityMetaVal}>{contenido.objetivo}</Text>
                </View>
            )}
            {contenido.metodologia && (
                <View style={pdfStyles.activityMetaRow}>
                    <Text style={pdfStyles.activityMetaKey}>Metodología:</Text>
                    <Text style={pdfStyles.activityMetaVal}>{contenido.metodologia}</Text>
                </View>
            )}
            {contenido.herramientas && (
                <View style={pdfStyles.activityMetaRow}>
                    <Text style={pdfStyles.activityMetaKey}>Herramientas:</Text>
                    <Text style={pdfStyles.activityMetaVal}>{contenido.herramientas}</Text>
                </View>
            )}
            {contenido.escala_evaluacion && (
                <View style={pdfStyles.activityMetaRow}>
                    <Text style={pdfStyles.activityMetaKey}>Evaluación:</Text>
                    <Text style={pdfStyles.activityMetaVal}>{contenido.escala_evaluacion}</Text>
                </View>
            )}
            {contenido.canal_entrega && (
                <View style={pdfStyles.activityMetaRow}>
                    <Text style={pdfStyles.activityMetaKey}>Entrega:</Text>
                    <Text style={pdfStyles.activityMetaVal}>{contenido.canal_entrega}</Text>
                </View>
            )}
        </View>
    );
};
