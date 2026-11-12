import { StyleSheet } from '@react-pdf/renderer';

export const pdfStyles = StyleSheet.create({
    page: {
        fontFamily: 'Helvetica',
        fontSize: 10,
        color: '#111C2D',
        lineHeight: 1.4,
        paddingTop: 36,
        paddingBottom: 45,
        paddingHorizontal: 40,
    },
    pageCompact: {
        fontFamily: 'Helvetica',
        fontSize: 9.5,
        color: '#111C2D',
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
        color: '#111C2D',
    },
    headerCourse: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 11,
        textAlign: 'center',
        marginBottom: 2,
        color: '#434655',
    },
    headerMeta: {
        fontSize: 9.5,
        textAlign: 'center',
        color: '#434655',
        marginBottom: 1,
    },
    headerPointsBadge: {
        marginTop: 4,
        fontSize: 8.5,
        fontFamily: 'Helvetica-Bold',
        color: '#505F76',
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
        borderColor: '#111C2D',
        borderRadius: 4,
        padding: 8,
    },
    studentBoxSide: {
        width: 100,
        borderWidth: 1,
        borderColor: '#111C2D',
        borderRadius: 4,
        padding: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    studentFieldLabel: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 9,
        color: '#111C2D',
        marginBottom: 4,
    },
    // Metadatos de Actividad (Labs/Proyectos)
    activityMetaContainer: {
        borderLeftWidth: 3,
        borderLeftColor: '#BA1A1A',
        backgroundColor: '#F9F9FF',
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
        color: '#434655',
    },
    activityMetaVal: {
        fontSize: 9,
        flex: 1,
        color: '#434655',
    },
    // Instrucciones
    instructionsContainer: {
        backgroundColor: '#F9F9FF',
        borderWidth: 1,
        borderColor: '#E5E7EB',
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
        color: '#505F76',
    },
    instructionText: {
        flex: 1,
        fontSize: 9,
        color: '#434655',
        lineHeight: 1.35,
    },
    alertCopia: {
        marginTop: 6,
        paddingTop: 6,
        borderTopWidth: 1,
        borderTopColor: '#E5E7EB',
        fontSize: 8.5,
        fontFamily: 'Helvetica-Bold',
        color: '#BA1A1A',
    },
    // Títulos de Sección
    sectionContainer: {
        marginTop: 10,
        marginBottom: 8,
        borderBottomWidth: 1.5,
        borderBottomColor: '#111C2D',
        paddingBottom: 3,
    },
    sectionTitle: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 11,
        color: '#111C2D',
        textTransform: 'uppercase',
    },
    sectionDesc: {
        fontSize: 8.5,
        color: '#505F76',
        marginTop: 1,
    },
    // Ítems de Pregunta
    questionContainer: {
        marginBottom: 12,
    },
    questionHeader: {
        flexDirection: 'row',
        marginBottom: 4,
        gap: 4,
    },
    questionPoints: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 9.5,
        color: '#111C2D',
    },
    questionText: {
        flex: 1,
        fontFamily: 'Helvetica',
        fontSize: 9.5,
        color: '#434655',
        lineHeight: 1.35,
    },
    alternativaItem: {
        flexDirection: 'row',
        alignItems: 'center',
        marginLeft: 14,
        marginBottom: 3,
        gap: 6,
    },
    alternativaBox: {
        width: 14,
        height: 14,
        borderWidth: 1,
        borderColor: '#111C2D',
        borderRadius: 2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    alternativaLetter: {
        fontSize: 8,
        fontFamily: 'Helvetica-Bold',
        color: '#111C2D',
    },
    alternativaText: {
        fontSize: 9,
        color: '#434655',
    },
    subIncisoRow: {
        marginLeft: 10,
        marginTop: 4,
        marginBottom: 4,
    },
    subIncisoHeader: {
        flexDirection: 'row',
        gap: 4,
        marginBottom: 2,
    },
    subIncisoLetter: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 9,
        color: '#434655',
    },
    subIncisoText: {
        flex: 1,
        fontSize: 9,
        color: '#434655',
        lineHeight: 1.3,
    },
    dottedLine: {
        borderBottomWidth: 1,
        borderBottomColor: '#646878',
        borderBottomStyle: 'dashed',
        height: 14,
        marginVertical: 1,
    },
    answerBox: {
        borderWidth: 1,
        borderColor: '#E5E7EB',
        borderRadius: 3,
        backgroundColor: '#F9F9FF',
        marginTop: 3,
        marginBottom: 4,
    },
    // Código Fuente
    codeContainer: {
        backgroundColor: '#F9F9FF',
        borderWidth: 1,
        borderColor: '#E5E7EB',
        borderRadius: 4,
        padding: 8,
        marginVertical: 6,
    },
    codeTitle: {
        fontSize: 8,
        fontFamily: 'Helvetica-Bold',
        color: '#505F76',
        marginBottom: 4,
        borderBottomWidth: 1,
        borderBottomColor: '#E5E7EB',
        paddingBottom: 2,
    },
    codeText: {
        fontFamily: 'Courier',
        fontSize: 8.5,
        color: '#111C2D',
        lineHeight: 1.3,
    },
    // Imagen / Figura
    imageContainer: {
        alignItems: 'center',
        marginVertical: 8,
    },
    imageEpigrafe: {
        fontSize: 8,
        fontStyle: 'italic',
        color: '#505F76',
        textAlign: 'center',
    },
    // Tablas Rúbrica y Cotejo
    tableContainer: {
        marginVertical: 10,
        borderWidth: 1,
        borderColor: '#646878',
    },
    tableHeaderRow: {
        flexDirection: 'row',
        backgroundColor: '#E5E7EB',
        borderBottomWidth: 1,
        borderBottomColor: '#646878',
    },
    tableRow: {
        flexDirection: 'row',
        borderBottomWidth: 1,
        borderBottomColor: '#E5E7EB',
        minHeight: 28,
    },
    tableCellHeader: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 8,
        color: '#111C2D',
        padding: 4,
        textAlign: 'center',
        borderRightWidth: 1,
        borderRightColor: '#646878',
    },
    tableCell: {
        fontSize: 7.5,
        color: '#434655',
        padding: 4,
        borderRightWidth: 1,
        borderRightColor: '#E5E7EB',
    },
    feedbackBox: {
        borderWidth: 1,
        borderColor: '#E5E7EB',
        borderRadius: 4,
        padding: 6,
        marginTop: 10,
        minHeight: 45,
    },
    feedbackLabel: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 8.5,
        color: '#505F76',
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
        color: '#646878',
        borderTopWidth: 1,
        borderTopColor: '#E5E7EB',
        paddingTop: 4,
    },
});

export const getLogoUrl = (url?: string) => {
    if (url && (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:'))) {
        return url;
    }
    const path = url || '/img/logos/utalca-logo.png';
    if (typeof window !== 'undefined' && window.location?.origin) {
        return `${window.location.origin}${path.startsWith('/') ? '' : '/'}${path}`;
    }
    // Entorno Node.js (SSR en Astro): resolver como Data URI base64 para @react-pdf/renderer
    if (typeof window === 'undefined' && typeof process !== 'undefined') {
        try {
            const fs = (globalThis as any).process?.getBuiltinModule ? (globalThis as any).process.getBuiltinModule('fs') : null;
            const p = (globalThis as any).process?.getBuiltinModule ? (globalThis as any).process.getBuiltinModule('path') : null;
            if (fs && p) {
                const cleanRel = path.startsWith('/') ? path.slice(1) : path;
                const fullPath = p.resolve(process.cwd(), 'public', cleanRel);
                if (fs.existsSync(fullPath)) {
                    const ext = p.extname(fullPath).slice(1) || 'png';
                    const b64 = fs.readFileSync(fullPath).toString('base64');
                    return `data:image/${ext};base64,${b64}`;
                }
            }
        } catch {
            // Fallback silencioso
        }
    }
    return path;
};
