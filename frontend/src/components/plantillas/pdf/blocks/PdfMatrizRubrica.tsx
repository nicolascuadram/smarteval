import React from 'react';
import { View, Text } from '@react-pdf/renderer';
import type { MatrizRubricaPayload } from '@core/types/template.types';
import { pdfStyles } from '../pdfStyles';

interface PdfMatrizRubricaProps {
    contenido: MatrizRubricaPayload;
    breakPage?: boolean;
}

export const PdfMatrizRubrica: React.FC<PdfMatrizRubricaProps> = ({ contenido, breakPage }) => {
    const totalNiveles = Math.min(Math.max(contenido.niveles.length || 5, 3), 7);
    const tienePeso = Boolean(contenido.mostrar_peso);

    // Distribución proporcional horizontal según la cantidad de niveles (3 a 7)
    let widthCriterio = 22;
    let widthPeso = tienePeso ? 8 : 0;

    if (totalNiveles <= 4) {
        widthCriterio = tienePeso ? 24 : 28;
        widthPeso = tienePeso ? 8 : 0;
    } else if (totalNiveles >= 6) {
        widthCriterio = tienePeso ? 18 : 22;
        widthPeso = tienePeso ? 7 : 0;
    }

    const widthRestante = 100 - widthCriterio - widthPeso;
    const colWidthNivel = `${(widthRestante / totalNiveles).toFixed(2)}%`;
    const colWidthCriterio = `${widthCriterio}%`;
    const colWidthPeso = `${widthPeso}%`;

    // Escala tipográfica adaptativa para garantizar legibilidad sin desbordes
    const fontSizeHeader = totalNiveles <= 4 ? 8 : totalNiveles === 5 ? 7.5 : 6.5;
    const fontSizeNote = totalNiveles <= 4 ? 7 : totalNiveles === 5 ? 6.5 : 5.5;
    const fontSizeCell = totalNiveles <= 4 ? 7.5 : totalNiveles === 5 ? 7 : 6;

    return (
        <View break={breakPage}>
            <View style={pdfStyles.tableContainer}>
                {/* Cabecera */}
                <View style={pdfStyles.tableHeaderRow} wrap={false}>
                    <Text style={[pdfStyles.tableCellHeader, { width: colWidthCriterio, fontSize: fontSizeHeader }]}>
                        COMPONENTE / CRITERIO
                    </Text>
                    {contenido.niveles.map((n) => (
                        <View key={n.id} style={[pdfStyles.tableCellHeader, { width: colWidthNivel }]}>
                            <Text style={{ fontSize: fontSizeHeader, fontFamily: 'Helvetica-Bold' }}>{n.titulo}</Text>
                            <Text style={{ fontSize: fontSizeNote, fontFamily: 'Helvetica' }}>{n.rango_nota}</Text>
                        </View>
                    ))}
                    {tienePeso && (
                        <Text style={[pdfStyles.tableCellHeader, { width: colWidthPeso, fontSize: fontSizeHeader, borderRightWidth: 0 }]}>
                            PESO
                        </Text>
                    )}
                </View>

                {/* Filas de Criterios */}
                {contenido.criterios.map((crit) => (
                    <View key={crit.id} style={pdfStyles.tableRow} wrap={false}>
                        <Text style={[pdfStyles.tableCell, { width: colWidthCriterio, fontSize: fontSizeCell, fontFamily: 'Helvetica-Bold' }]}>
                            {crit.nombre}
                        </Text>
                        {contenido.niveles.map((n) => (
                            <Text key={n.id} style={[pdfStyles.tableCell, { width: colWidthNivel, fontSize: fontSizeCell }]}>
                                {crit.descriptores_por_nivel[n.id] || '-'}
                            </Text>
                        ))}
                        {tienePeso && (
                            <Text style={[pdfStyles.tableCell, { width: colWidthPeso, fontSize: fontSizeCell, textAlign: 'center', borderRightWidth: 0, fontFamily: 'Helvetica-Bold' }]}>
                                {crit.peso_porcentaje}%
                            </Text>
                        )}
                    </View>
                ))}
            </View>

            {/* Espacio para Retroalimentación */}
            {contenido.espacio_retroalimentacion && (
                <View style={pdfStyles.feedbackBox}>
                    <Text style={pdfStyles.feedbackLabel}>Observaciones y Retroalimentación del Docente:</Text>
                </View>
            )}
        </View>
    );
};
