import React from 'react';
import {
    Document,
    Page,
    View,
    Text,
    Image,
    StyleSheet,
} from '@react-pdf/renderer';
import type {
    DocumentoPlantillaJSON,
    BloqueDocumento,
    EncabezadoInstitucionalPayload,
    DatosEstudiantePayload,
    MetadatosActividadPayload,
    InstruccionesPayload,
    SeccionTituloPayload,
    ItemPreguntaPayload,
    CodigoFuentePayload,
    ImagenFiguraPayload,
    MatrizRubricaPayload,
    TablaListaCotejoPayload,
    TextoLibrePayload,
} from '../../../../types/template.types';

const styles = StyleSheet.create({
    page: {
        fontFamily: 'Helvetica',
        fontSize: 10,
        color: '#111827',
        lineHeight: 1.4,
        paddingTop: 36,
        paddingBottom: 45,
        paddingHorizontal: 40,
    },
    pageCompact: {
        fontFamily: 'Helvetica',
        fontSize: 9.5,
        color: '#111827',
        lineHeight: 1.35,
        paddingTop: 28,
        paddingBottom: 38,
        paddingHorizontal: 30,
    },
    // Encabezado
    headerContainer: {
        marginBottom: 14,
        alignItems: 'center',
    },
    logoContainer: {
        marginBottom: 8,
        alignItems: 'center',
    },
    headerTitle: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 13,
        textAlign: 'center',
        textTransform: 'uppercase',
        marginBottom: 3,
        color: '#0F172A',
    },
    headerCourse: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 11,
        textAlign: 'center',
        marginBottom: 2,
        color: '#1E293B',
    },
    headerMeta: {
        fontSize: 9.5,
        textAlign: 'center',
        color: '#334155',
        marginBottom: 1,
    },
    headerPointsBadge: {
        marginTop: 4,
        fontSize: 8.5,
        fontFamily: 'Helvetica-Bold',
        color: '#475569',
        textAlign: 'center',
    },
    // Cuadro de Alumno (Exámenes presenciales)
    studentBoxRow: {
        flexDirection: 'row',
        marginBottom: 14,
        gap: 8,
    },
    studentBoxMain: {
        flex: 1,
        borderWidth: 1,
        borderColor: '#0F172A',
        borderRadius: 4,
        padding: 8,
    },
    studentBoxSide: {
        width: 100,
        borderWidth: 1,
        borderColor: '#0F172A',
        borderRadius: 4,
        padding: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    studentFieldLabel: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 9,
        color: '#0F172A',
        marginBottom: 4,
    },
    // Metadatos de Actividad (Labs/Proyectos)
    activityMetaContainer: {
        borderLeftWidth: 3,
        borderLeftColor: '#C8102E',
        backgroundColor: '#F8FAFC',
        paddingVertical: 6,
        paddingHorizontal: 10,
        marginBottom: 12,
        borderRadius: 2,
    },
    activityMetaRow: {
        flexDirection: 'row',
        marginBottom: 2,
    },
    activityMetaKey: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 9,
        width: 95,
        color: '#1E293B',
    },
    activityMetaVal: {
        fontSize: 9,
        flex: 1,
        color: '#334155',
    },
    // Instrucciones
    instructionsContainer: {
        backgroundColor: '#F8FAFC',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: 4,
        padding: 8,
        marginBottom: 12,
    },
    instructionItem: {
        flexDirection: 'row',
        marginBottom: 3,
    },
    bullet: {
        width: 12,
        fontSize: 9,
        color: '#64748B',
    },
    instructionText: {
        flex: 1,
        fontSize: 9,
        color: '#334155',
    },
    alertCopia: {
        marginTop: 5,
        paddingTop: 4,
        borderTopWidth: 1,
        borderTopColor: '#E2E8F0',
        fontFamily: 'Helvetica-Oblique',
        fontSize: 8.5,
        color: '#DC2626',
    },
    // Secciones
    sectionContainer: {
        marginTop: 10,
        marginBottom: 8,
        borderBottomWidth: 1,
        borderBottomColor: '#CBD5E1',
        paddingBottom: 4,
    },
    sectionTitle: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 11,
        color: '#0F172A',
    },
    sectionDesc: {
        fontSize: 8.5,
        color: '#64748B',
        marginTop: 2,
        fontFamily: 'Helvetica-Oblique',
    },
    // Preguntas
    questionContainer: {
        marginBottom: 12,
    },
    questionHeader: {
        flexDirection: 'row',
        marginBottom: 4,
    },
    questionPoints: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 9.5,
        color: '#0F172A',
        marginRight: 4,
    },
    questionText: {
        fontSize: 9.5,
        flex: 1,
        color: '#1E293B',
    },
    // Sub incisos
    subIncisoRow: {
        marginTop: 6,
        marginLeft: 10,
    },
    subIncisoHeader: {
        flexDirection: 'row',
        marginBottom: 3,
    },
    subIncisoLetter: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 9,
        width: 20,
        color: '#0F172A',
    },
    subIncisoText: {
        fontSize: 9,
        flex: 1,
        color: '#1E293B',
    },
    // Respuestas
    dottedLine: {
        borderBottomWidth: 1,
        borderBottomColor: '#94A3B8',
        borderBottomStyle: 'dotted',
        height: 16,
        marginBottom: 2,
    },
    answerBox: {
        borderWidth: 1,
        borderColor: '#CBD5E1',
        borderRadius: 3,
        marginTop: 4,
        marginBottom: 4,
    },
    // Alternativas
    alternativaItem: {
        flexDirection: 'row',
        marginLeft: 14,
        marginBottom: 3,
        alignItems: 'center',
    },
    alternativaBox: {
        width: 16,
        height: 16,
        borderWidth: 1,
        borderColor: '#475569',
        borderRadius: 2,
        marginRight: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    alternativaLetter: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 8.5,
        color: '#0F172A',
    },
    alternativaText: {
        fontSize: 9,
        color: '#334155',
        flex: 1,
    },
    // Código Fuente
    codeContainer: {
        backgroundColor: '#F8FAFC',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: 4,
        padding: 8,
        marginVertical: 6,
    },
    codeTitle: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 8.5,
        color: '#475569',
        marginBottom: 4,
        borderBottomWidth: 1,
        borderBottomColor: '#E2E8F0',
        paddingBottom: 2,
    },
    codeText: {
        fontFamily: 'Courier',
        fontSize: 8.5,
        color: '#0F172A',
        lineHeight: 1.35,
    },
    // Imagen / Figura
    imageContainer: {
        marginVertical: 8,
        alignItems: 'center',
    },
    imageEpigrafe: {
        marginTop: 4,
        fontSize: 8.5,
        fontFamily: 'Helvetica-Oblique',
        color: '#475569',
        textAlign: 'center',
    },
    // Tablas Rúbrica y Cotejo
    tableContainer: {
        marginVertical: 10,
        borderWidth: 1,
        borderColor: '#94A3B8',
    },
    tableHeaderRow: {
        flexDirection: 'row',
        backgroundColor: '#E2E8F0',
        borderBottomWidth: 1,
        borderBottomColor: '#94A3B8',
    },
    tableRow: {
        flexDirection: 'row',
        borderBottomWidth: 1,
        borderBottomColor: '#E2E8F0',
        minHeight: 28,
    },
    tableCellHeader: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 8,
        color: '#0F172A',
        padding: 4,
        textAlign: 'center',
        borderRightWidth: 1,
        borderRightColor: '#94A3B8',
    },
    tableCell: {
        fontSize: 7.5,
        color: '#1E293B',
        padding: 4,
        borderRightWidth: 1,
        borderRightColor: '#E2E8F0',
    },
    feedbackBox: {
        borderWidth: 1,
        borderColor: '#CBD5E1',
        borderRadius: 4,
        padding: 6,
        marginTop: 10,
        minHeight: 45,
    },
    feedbackLabel: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 8.5,
        color: '#475569',
        marginBottom: 2,
    },
    // Footer
    pageFooter: {
        position: 'absolute',
        bottom: 18,
        left: 40,
        right: 40,
        textAlign: 'center',
        fontSize: 8,
        color: '#94A3B8',
        borderTopWidth: 1,
        borderTopColor: '#E2E8F0',
        paddingTop: 4,
    },
});

// Helper para normalizar la URL del logo en entornos navegador/PDF
const getLogoUrl = (url?: string) => {
    if (url && (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:'))) {
        return url;
    }
    const path = url || '/img/logos/utalca-logo.png';
    if (typeof window !== 'undefined' && window.location?.origin) {
        return `${window.location.origin}${path.startsWith('/') ? '' : '/'}${path}`;
    }
    return path;
};

interface LogoUtalcaPdfProps {
    url?: string;
}

// Logo UTalca para React-PDF (Carga directa de imagen PNG)
const LogoUtalcaPdf: React.FC<LogoUtalcaPdfProps> = ({ url }) => {
    const src = getLogoUrl(url);

    return (
        <View style={styles.logoContainer}>
            <Image
                src={src}
                style={{
                    width: 54,
                    height: 54,
                    objectFit: 'contain',
                }}
            />
        </View>
    );
};

interface DocumentoPdfRendererProps {
    data: DocumentoPlantillaJSON;
}

export const DocumentoPdfRenderer: React.FC<DocumentoPdfRendererProps> = ({ data }) => {
    const isCompact = data.configuracion_global?.margenes === 'COMPACTO';
    const pageStyle = isCompact ? styles.pageCompact : styles.page;

    const renderBloque = (bloque: BloqueDocumento) => {
        const breakPage = !!bloque.salto_pagina_antes;

        switch (bloque.tipo) {
            case 'ENCABEZADO_INSTITUCIONAL': {
                const c = bloque.contenido;
                return (
                    <View key={bloque.id} break={breakPage} style={styles.headerContainer}>
                        {c.mostrar_logo && <LogoUtalcaPdf url={c.logo_url} />}
                        <Text style={styles.headerTitle}>{c.titulo_evaluacion}</Text>
                        <Text style={styles.headerCourse}>
                            {c.asignatura} {c.codigo_asignatura ? `(${c.codigo_asignatura})` : ''}
                        </Text>
                        <Text style={styles.headerMeta}>{c.docente}</Text>
                        <Text style={styles.headerMeta}>
                            {c.facultad ? `${c.facultad} • ` : ''}{c.fecha}
                        </Text>
                        {(c.puntaje_total || c.exigencia) && (
                            <Text style={styles.headerPointsBadge}>
                                Puntaje Total: {c.puntaje_total} • Exigencia: {c.exigencia}
                                {c.tiempo_estimado ? ` • Tiempo: ${c.tiempo_estimado}` : ''}
                            </Text>
                        )}
                    </View>
                );
            }

            case 'DATOS_ESTUDIANTE': {
                const c = bloque.contenido;
                return (
                    <View key={bloque.id} break={breakPage} style={styles.studentBoxRow}>
                        <View style={styles.studentBoxMain}>
                            {c.mostrar_seccion && (
                                <Text style={styles.studentFieldLabel}>{c.etiqueta_seccion || 'SECCION:'}</Text>
                            )}
                            {c.mostrar_nombre && (
                                <Text style={styles.studentFieldLabel}>{c.texto_nombre_placeholder || 'NOMBRE:'}</Text>
                            )}
                            {c.mostrar_rut && (
                                <Text style={[styles.studentFieldLabel, { marginBottom: 0 }]}>R.U.T.:</Text>
                            )}
                        </View>
                        {c.mostrar_numero_copia && (
                            <View style={styles.studentBoxSide}>
                                <Text style={{ fontFamily: 'Helvetica-Bold', fontSize: 8.5, color: '#475569' }}>
                                    NÚMERO
                                </Text>
                            </View>
                        )}
                    </View>
                );
            }

            case 'METADATOS_ACTIVIDAD': {
                const c = bloque.contenido;
                return (
                    <View key={bloque.id} break={breakPage} style={styles.activityMetaContainer}>
                        {c.objetivo && (
                            <View style={styles.activityMetaRow}>
                                <Text style={styles.activityMetaKey}>Objetivo:</Text>
                                <Text style={styles.activityMetaVal}>{c.objetivo}</Text>
                            </View>
                        )}
                        {c.metodologia && (
                            <View style={styles.activityMetaRow}>
                                <Text style={styles.activityMetaKey}>Metodología:</Text>
                                <Text style={styles.activityMetaVal}>{c.metodologia}</Text>
                            </View>
                        )}
                        {c.herramientas && (
                            <View style={styles.activityMetaRow}>
                                <Text style={styles.activityMetaKey}>Herramientas:</Text>
                                <Text style={styles.activityMetaVal}>{c.herramientas}</Text>
                            </View>
                        )}
                        {c.escala_evaluacion && (
                            <View style={styles.activityMetaRow}>
                                <Text style={styles.activityMetaKey}>Evaluación:</Text>
                                <Text style={styles.activityMetaVal}>{c.escala_evaluacion}</Text>
                            </View>
                        )}
                        {c.canal_entrega && (
                            <View style={styles.activityMetaRow}>
                                <Text style={styles.activityMetaKey}>Entrega:</Text>
                                <Text style={styles.activityMetaVal}>{c.canal_entrega}</Text>
                            </View>
                        )}
                    </View>
                );
            }

            case 'INSTRUCCIONES_GENERALES': {
                const c = bloque.contenido;
                return (
                    <View key={bloque.id} break={breakPage} style={styles.instructionsContainer}>
                        {c.items.map((item, idx) => (
                            <View key={idx} style={styles.instructionItem}>
                                <Text style={styles.bullet}>•</Text>
                                <Text style={styles.instructionText}>{item}</Text>
                            </View>
                        ))}
                        {c.mostrar_alerta_copia && c.texto_alerta_copia && (
                            <Text style={styles.alertCopia}>{c.texto_alerta_copia}</Text>
                        )}
                    </View>
                );
            }

            case 'SECCION_TITULO': {
                const c = bloque.contenido;
                return (
                    <View key={bloque.id} break={breakPage} style={styles.sectionContainer}>
                        <Text style={styles.sectionTitle}>
                            {c.numero_seccion ? `${c.numero_seccion}. ` : ''}{c.titulo}
                            {c.puntaje_seccion ? ` (${c.puntaje_seccion})` : ''}
                        </Text>
                        {c.descripcion && <Text style={styles.sectionDesc}>{c.descripcion}</Text>}
                    </View>
                );
            }

            case 'ITEM_PREGUNTA': {
                const c = bloque.contenido;
                return (
                    <View key={bloque.id} break={breakPage} style={styles.questionContainer} wrap={false}>
                        <View style={styles.questionHeader}>
                            {c.puntaje && <Text style={styles.questionPoints}>({c.puntaje})</Text>}
                            <Text style={styles.questionText}>{c.enunciado}</Text>
                        </View>

                        {/* Modo Selección Múltiple */}
                        {c.modalidad === 'SELECCION_MULTIPLE' && (
                            <View style={{ marginTop: 4 }}>
                                {c.opciones_alternativas.map((alt) => (
                                    <View key={alt.id} style={styles.alternativaItem}>
                                        <View style={styles.alternativaBox}>
                                            <Text style={styles.alternativaLetter}>{alt.letra}</Text>
                                        </View>
                                        <Text style={styles.alternativaText}>{alt.texto}</Text>
                                    </View>
                                ))}
                            </View>
                        )}

                        {/* Modo Sub Incisos (a, b, c) */}
                        {c.modalidad === 'SUB_INCISOS' && (
                            <View>
                                {c.sub_incisos.map((sub) => (
                                    <View key={sub.id} style={styles.subIncisoRow}>
                                        <View style={styles.subIncisoHeader}>
                                            <Text style={styles.subIncisoLetter}>{sub.letra})</Text>
                                            <Text style={styles.subIncisoText}>
                                                {sub.puntaje ? `(${sub.puntaje}) ` : ''}{sub.enunciado}
                                            </Text>
                                        </View>
                                        {sub.tipo_respuesta === 'LINEAS_PUNTEADAS' && (
                                            <View style={{ marginTop: 2, marginBottom: 4 }}>
                                                {Array.from({ length: Math.max(1, sub.cantidad_lineas || 2) }).map((_, i) => (
                                                    <View key={i} style={styles.dottedLine} />
                                                ))}
                                            </View>
                                        )}
                                        {sub.tipo_respuesta === 'CUADRO_TEXTO' && (
                                            <View style={[styles.answerBox, { height: (sub.cantidad_lineas || 4) * 16 }]} />
                                        )}
                                    </View>
                                ))}
                            </View>
                        )}

                        {/* Modo Desarrollo Simple */}
                        {c.modalidad === 'DESARROLLO' && (
                            <View style={{ marginTop: 4 }}>
                                {c.tipo_respuesta === 'LINEAS_PUNTEADAS' && (
                                    <View>
                                        {Array.from({ length: Math.max(1, c.cantidad_lineas || 3) }).map((_, i) => (
                                            <View key={i} style={styles.dottedLine} />
                                        ))}
                                    </View>
                                )}
                                {c.tipo_respuesta === 'CUADRO_TEXTO' && (
                                    <View style={[styles.answerBox, { height: (c.cantidad_lineas || 5) * 18 }]} />
                                )}
                            </View>
                        )}
                    </View>
                );
            }

            case 'CODIGO_FUENTE': {
                const c = bloque.contenido;
                return (
                    <View key={bloque.id} break={breakPage} style={styles.codeContainer} wrap={false}>
                        {c.titulo_archivo && <Text style={styles.codeTitle}>{c.titulo_archivo}</Text>}
                        <Text style={styles.codeText}>{c.codigo}</Text>
                    </View>
                );
            }

            case 'IMAGEN_FIGURA': {
                const c = bloque.contenido;
                if (!c.url) return null;
                return (
                    <View key={bloque.id} break={breakPage} style={styles.imageContainer} wrap={false}>
                        <Image
                            src={c.url}
                            style={{
                                width: `${c.ancho_porcentaje || 80}%`,
                                maxHeight: 220,
                                objectFit: 'contain',
                            }}
                        />
                        {c.epigrafe && <Text style={styles.imageEpigrafe}>{c.epigrafe}</Text>}
                    </View>
                );
            }

            case 'MATRIZ_RUBRICA': {
                const c = bloque.contenido;
                const totalNiveles = c.niveles.length;
                const colWidthNivel = `${Math.floor(70 / totalNiveles)}%`;

                return (
                    <View key={bloque.id} break={breakPage} wrap={false}>
                        <View style={styles.tableContainer}>
                            {/* Cabecera */}
                            <View style={styles.tableHeaderRow}>
                                <Text style={[styles.tableCellHeader, { width: '22%' }]}>COMPONENTE / CRITERIO</Text>
                                {c.niveles.map((n) => (
                                    <View key={n.id} style={[styles.tableCellHeader, { width: colWidthNivel }]}>
                                        <Text>{n.titulo}</Text>
                                        <Text style={{ fontSize: 7, fontFamily: 'Helvetica' }}>{n.rango_nota}</Text>
                                    </View>
                                ))}
                                {c.mostrar_peso && (
                                    <Text style={[styles.tableCellHeader, { width: '8%', borderRightWidth: 0 }]}>PESO</Text>
                                )}
                            </View>

                            {/* Filas de Criterios */}
                            {c.criterios.map((crit) => (
                                <View key={crit.id} style={styles.tableRow}>
                                    <Text style={[styles.tableCell, { width: '22%', fontFamily: 'Helvetica-Bold' }]}>
                                        {crit.nombre}
                                    </Text>
                                    {c.niveles.map((n) => (
                                        <Text key={n.id} style={[styles.tableCell, { width: colWidthNivel }]}>
                                            {crit.descriptores_por_nivel[n.id] || '-'}
                                        </Text>
                                    ))}
                                    {c.mostrar_peso && (
                                        <Text style={[styles.tableCell, { width: '8%', textAlign: 'center', borderRightWidth: 0, fontFamily: 'Helvetica-Bold' }]}>
                                            {crit.peso_porcentaje}%
                                        </Text>
                                    )}
                                </View>
                            ))}
                        </View>

                        {/* Espacio para Retroalimentación */}
                        {c.espacio_retroalimentacion && (
                            <View style={styles.feedbackBox}>
                                <Text style={styles.feedbackLabel}>Observaciones y Retroalimentación del Docente:</Text>
                            </View>
                        )}
                    </View>
                );
            }

            case 'TABLA_LISTA_COTEJO': {
                const c = bloque.contenido;
                return (
                    <View key={bloque.id} break={breakPage} wrap={false}>
                        <View style={styles.tableContainer}>
                            {/* Cabecera */}
                            <View style={styles.tableHeaderRow}>
                                <Text style={[styles.tableCellHeader, { width: '6%' }]}>N°</Text>
                                <Text style={[styles.tableCellHeader, { width: '54%' }]}>INDICADOR / REQUISITO OBSERVABLE</Text>
                                <Text style={[styles.tableCellHeader, { width: '12%' }]}>CUMPLE</Text>
                                {c.mostrar_puntajes && (
                                    <Text style={[styles.tableCellHeader, { width: '12%' }]}>PUNTAJE</Text>
                                )}
                                {c.mostrar_observaciones && (
                                    <Text style={[styles.tableCellHeader, { width: '16%', borderRightWidth: 0 }]}>OBSERVACIONES</Text>
                                )}
                            </View>

                            {/* Filas */}
                            {c.items.map((it) => (
                                <View key={it.id} style={styles.tableRow}>
                                    <Text style={[styles.tableCell, { width: '6%', textAlign: 'center' }]}>{it.numero}</Text>
                                    <Text style={[styles.tableCell, { width: '54%' }]}>{it.indicador}</Text>
                                    <Text style={[styles.tableCell, { width: '12%', textAlign: 'center' }]}>[  ] SÍ  [  ] NO</Text>
                                    {c.mostrar_puntajes && (
                                        <Text style={[styles.tableCell, { width: '12%', textAlign: 'center' }]}>/ {it.puntaje_maximo} pts</Text>
                                    )}
                                    {c.mostrar_observaciones && (
                                        <Text style={[styles.tableCell, { width: '16%', borderRightWidth: 0 }]}>{it.observaciones_default}</Text>
                                    )}
                                </View>
                            ))}
                        </View>

                        {/* Firma evaluador */}
                        {c.mostrar_firma_evaluador && (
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
            }

            case 'TEXTO_LIBRE': {
                const c = bloque.contenido;
                return (
                    <View key={bloque.id} break={breakPage} style={{ marginVertical: 6 }}>
                        <Text style={{ fontSize: 9.5, color: '#1E293B', lineHeight: 1.4 }}>{c.contenido}</Text>
                    </View>
                );
            }

            default:
                return null;
        }
    };

    return (
        <Document title={data.titulo_documento} author="SmartEval">
            <Page size={data.configuracion_global?.tamano_hoja || 'A4'} style={pageStyle}>
                {data.bloques.map(renderBloque)}

                {/* Numeración automática de páginas */}
                {data.configuracion_global?.mostrar_numeracion_pagina && (
                    <Text
                        style={styles.pageFooter}
                        render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`}
                        fixed
                    />
                )}
            </Page>
        </Document>
    );
};
