import React from 'react';
import { View, Text, Image } from '@react-pdf/renderer';
import type { EncabezadoInstitucionalPayload } from '../../../../../types/template.types';
import { pdfStyles, getLogoUrl } from '../pdfStyles';

interface PdfEncabezadoProps {
    contenido: EncabezadoInstitucionalPayload;
    breakPage?: boolean;
}

export const PdfEncabezado: React.FC<PdfEncabezadoProps> = ({ contenido, breakPage }) => {
    const src = getLogoUrl(contenido.logo_url);

    return (
        <View break={breakPage} style={pdfStyles.headerContainer}>
            {contenido.mostrar_logo && (
                <View style={pdfStyles.logoContainer}>
                    <Image
                        src={src}
                        style={{
                            width: 54,
                            height: 54,
                            objectFit: 'contain',
                        }}
                    />
                </View>
            )}
            <Text style={pdfStyles.headerTitle}>{contenido.titulo_evaluacion}</Text>
            <Text style={pdfStyles.headerCourse}>
                {contenido.asignatura} {contenido.codigo_asignatura ? `(${contenido.codigo_asignatura})` : ''}
            </Text>
            <Text style={pdfStyles.headerMeta}>{contenido.docente}</Text>
            <Text style={pdfStyles.headerMeta}>
                {contenido.facultad ? `${contenido.facultad} • ` : ''}{contenido.fecha}
            </Text>
            {(contenido.puntaje_total || contenido.exigencia) && (
                <Text style={pdfStyles.headerPointsBadge}>
                    Puntaje Total: {contenido.puntaje_total} • Exigencia: {contenido.exigencia}
                    {contenido.tiempo_estimado ? ` • Tiempo: ${contenido.tiempo_estimado}` : ''}
                </Text>
            )}
        </View>
    );
};
