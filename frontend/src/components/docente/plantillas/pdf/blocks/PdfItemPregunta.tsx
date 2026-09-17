import React from 'react';
import { View, Text } from '@react-pdf/renderer';
import type { ItemPreguntaPayload } from '../../../../../types/template.types';
import { pdfStyles } from '../pdfStyles';

interface PdfItemPreguntaProps {
    contenido: ItemPreguntaPayload;
    breakPage?: boolean;
}

export const PdfItemPregunta: React.FC<PdfItemPreguntaProps> = ({ contenido, breakPage }) => {
    return (
        <View break={breakPage} style={pdfStyles.questionContainer} wrap={false}>
            <View style={pdfStyles.questionHeader}>
                {contenido.puntaje && <Text style={pdfStyles.questionPoints}>({contenido.puntaje})</Text>}
                <Text style={pdfStyles.questionText}>{contenido.enunciado}</Text>
            </View>

            {/* Modo Selección Múltiple */}
            {contenido.modalidad === 'SELECCION_MULTIPLE' && (
                <View style={{ marginTop: 4 }}>
                    {contenido.opciones_alternativas.map((alt) => (
                        <View key={alt.id} style={pdfStyles.alternativaItem}>
                            <View style={pdfStyles.alternativaBox}>
                                <Text style={pdfStyles.alternativaLetter}>{alt.letra}</Text>
                            </View>
                            <Text style={pdfStyles.alternativaText}>{alt.texto}</Text>
                        </View>
                    ))}
                </View>
            )}

            {/* Modo Sub Incisos (a, b, c) */}
            {contenido.modalidad === 'SUB_INCISOS' && (
                <View>
                    {contenido.sub_incisos.map((sub) => (
                        <View key={sub.id} style={pdfStyles.subIncisoRow}>
                            <View style={pdfStyles.subIncisoHeader}>
                                <Text style={pdfStyles.subIncisoLetter}>{sub.letra})</Text>
                                <Text style={pdfStyles.subIncisoText}>
                                    {sub.puntaje ? `(${sub.puntaje}) ` : ''}{sub.enunciado}
                                </Text>
                            </View>
                            {sub.tipo_respuesta === 'LINEAS_PUNTEADAS' && (
                                <View style={{ marginTop: 2, marginBottom: 4 }}>
                                    {Array.from({ length: Math.max(1, sub.cantidad_lineas || 2) }).map((_, i) => (
                                        <View key={i} style={pdfStyles.dottedLine} />
                                    ))}
                                </View>
                            )}
                            {sub.tipo_respuesta === 'CUADRO_TEXTO' && (
                                <View style={[pdfStyles.answerBox, { height: (sub.cantidad_lineas || 4) * 16 }]} />
                            )}
                        </View>
                    ))}
                </View>
            )}

            {/* Modo Desarrollo Simple */}
            {contenido.modalidad === 'DESARROLLO' && (
                <View style={{ marginTop: 4 }}>
                    {contenido.tipo_respuesta === 'LINEAS_PUNTEADAS' && (
                        <View>
                            {Array.from({ length: Math.max(1, contenido.cantidad_lineas || 3) }).map((_, i) => (
                                <View key={i} style={pdfStyles.dottedLine} />
                            ))}
                        </View>
                    )}
                    {contenido.tipo_respuesta === 'CUADRO_TEXTO' && (
                        <View style={[pdfStyles.answerBox, { height: (contenido.cantidad_lineas || 5) * 18 }]} />
                    )}
                </View>
            )}
        </View>
    );
};
