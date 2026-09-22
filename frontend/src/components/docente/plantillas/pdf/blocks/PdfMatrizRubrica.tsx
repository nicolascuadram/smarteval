import React from 'react';
import { View, Text } from '@react-pdf/renderer';
import type { MatrizRubricaPayload } from '../../../../../types/template.types';
import { pdfStyles } from '../pdfStyles';

interface PdfMatrizRubricaProps {
    contenido: MatrizRubricaPayload;
    breakPage?: boolean;
}

export const PdfMatrizRubrica: React.FC<PdfMatrizRubricaProps> = ({ contenido, breakPage }) => {
    const totalNiveles = contenido.niveles.length;
    const colWidthNivel = `${Math.floor(70 / totalNiveles)}%`;

    return (
        <View break={breakPage}>
            <View style={pdfStyles.tableContainer}>
                {/* Cabecera */}
                <View style={pdfStyles.tableHeaderRow} wrap={false}>
                    <Text style={[pdfStyles.tableCellHeader, { width: '22%' }]}>COMPONENTE / CRITERIO</Text>
                    {contenido.niveles.map((n) => (
                        <View key={n.id} style={[pdfStyles.tableCellHeader, { width: colWidthNivel }]}>
                            <Text>{n.titulo}</Text>
                            <Text style={{ fontSize: 7, fontFamily: 'Helvetica' }}>{n.rango_nota}</Text>
                        </View>
                    ))}
                    {contenido.mostrar_peso && (
                        <Text style={[pdfStyles.tableCellHeader, { width: '8%', borderRightWidth: 0 }]}>PESO</Text>
                    )}
                </View>

                {/* Filas de Criterios */}
                {contenido.criterios.map((crit) => (
                    <View key={crit.id} style={pdfStyles.tableRow} wrap={false}>
                        <Text style={[pdfStyles.tableCell, { width: '22%', fontFamily: 'Helvetica-Bold' }]}>
                            {crit.nombre}
                        </Text>
                        {contenido.niveles.map((n) => (
                            <Text key={n.id} style={[pdfStyles.tableCell, { width: colWidthNivel }]}>
                                {crit.descriptores_por_nivel[n.id] || '-'}
                            </Text>
                        ))}
                        {contenido.mostrar_peso && (
                            <Text style={[pdfStyles.tableCell, { width: '8%', textAlign: 'center', borderRightWidth: 0, fontFamily: 'Helvetica-Bold' }]}>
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
