import React from 'react';
import { View, Text } from '@react-pdf/renderer';
import type { TablaListaCotejoPayload } from '../../../../../types/template.types';
import { pdfStyles } from '../pdfStyles';

interface PdfTablaCotejoProps {
    contenido: TablaListaCotejoPayload;
    breakPage?: boolean;
}

export const PdfTablaCotejo: React.FC<PdfTablaCotejoProps> = ({ contenido, breakPage }) => {
    return (
        <View break={breakPage}>
            <View style={pdfStyles.tableContainer}>
                {/* Cabecera */}
                <View style={pdfStyles.tableHeaderRow} wrap={false}>
                    <Text style={[pdfStyles.tableCellHeader, { width: '6%' }]}>N°</Text>
                    <Text style={[pdfStyles.tableCellHeader, { width: '54%' }]}>INDICADOR / REQUISITO OBSERVABLE</Text>
                    <Text style={[pdfStyles.tableCellHeader, { width: '12%' }]}>CUMPLE</Text>
                    {contenido.mostrar_puntajes && (
                        <Text style={[pdfStyles.tableCellHeader, { width: '12%' }]}>PUNTAJE</Text>
                    )}
                    {contenido.mostrar_observaciones && (
                        <Text style={[pdfStyles.tableCellHeader, { width: '16%', borderRightWidth: 0 }]}>OBSERVACIONES</Text>
                    )}
                </View>

                {/* Filas */}
                {contenido.items.map((it) => (
                    <View key={it.id} style={pdfStyles.tableRow} wrap={false}>
                        <Text style={[pdfStyles.tableCell, { width: '6%', textAlign: 'center' }]}>{it.numero}</Text>
                        <Text style={[pdfStyles.tableCell, { width: '54%' }]}>{it.indicador}</Text>
                        <Text style={[pdfStyles.tableCell, { width: '12%', textAlign: 'center' }]}>[  ] SÍ  [  ] NO</Text>
                        {contenido.mostrar_puntajes && (
                            <Text style={[pdfStyles.tableCell, { width: '12%', textAlign: 'center' }]}>/ {it.puntaje_maximo} pts</Text>
                        )}
                        {contenido.mostrar_observaciones && (
                            <Text style={[pdfStyles.tableCell, { width: '16%', borderRightWidth: 0 }]}>{it.observaciones_default}</Text>
                        )}
                    </View>
                ))}
            </View>

            {/* Firma evaluador */}
            {contenido.mostrar_firma_evaluador && (
                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 24 }}>
                    <View style={{ width: 180, alignItems: 'center' }}>
                        <View style={{ width: 160, borderTopWidth: 1, borderTopColor: '#0F172A', marginBottom: 4 }} />
                        <Text style={{ fontSize: 8.5, fontFamily: 'Helvetica-Bold', color: '#1E293B' }}>
                            Firma del Evaluador
                        </Text>
                    </View>
                </View>
            )}
        </View>
    );
};
