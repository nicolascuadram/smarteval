import React from 'react';
import { View, Text } from '@react-pdf/renderer';
import type { DatosEstudiantePayload } from '@core/types/template.types';
import { pdfStyles } from '../pdfStyles';

interface PdfDatosEstudianteProps {
    contenido: DatosEstudiantePayload;
    breakPage?: boolean;
}

export const PdfDatosEstudiante: React.FC<PdfDatosEstudianteProps> = ({ contenido, breakPage }) => {
    return (
        <View break={breakPage} style={pdfStyles.studentBoxRow}>
            <View style={pdfStyles.studentBoxMain}>
                {contenido.mostrar_seccion && (
                    <Text style={pdfStyles.studentFieldLabel}>{contenido.etiqueta_seccion || 'SECCION:'}</Text>
                )}
                {contenido.mostrar_nombre && (
                    <Text style={pdfStyles.studentFieldLabel}>{contenido.texto_nombre_placeholder || 'NOMBRE:'}</Text>
                )}
                {contenido.mostrar_rut && (
                    <Text style={[pdfStyles.studentFieldLabel, !contenido.mostrar_matricula ? { marginBottom: 0 } : {}]}>R.U.T.:</Text>
                )}
                {contenido.mostrar_matricula && (
                    <Text style={[pdfStyles.studentFieldLabel, { marginBottom: 0 }]}>MATRÍCULA:</Text>
                )}
            </View>
            {contenido.mostrar_numero_copia && (
                <View style={pdfStyles.studentBoxSide}>
                    <Text style={{ fontFamily: 'Helvetica-Bold', fontSize: 8.5, color: '#475569' }}>
                        NÚMERO
                    </Text>
                </View>
            )}
        </View>
    );
};
