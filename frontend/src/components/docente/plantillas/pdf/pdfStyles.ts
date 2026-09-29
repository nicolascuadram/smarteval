import { StyleSheet } from '@react-pdf/renderer';

export const pdfStyles = StyleSheet.create({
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
        color: '#475569',
    },
    instructionText: {
        flex: 1,
        fontSize: 9,
        color: '#334155',
        lineHeight: 1.35,
    },
    alertCopia: {
        marginTop: 6,
        paddingTop: 6,
        borderTopWidth: 1,
        borderTopColor: '#E2E8F0',
        fontSize: 8.5,
        fontFamily: 'Helvetica-Bold',
        color: '#C8102E',
    },
    // Títulos de Sección
    sectionContainer: {
        marginTop: 10,
        marginBottom: 8,
        borderBottomWidth: 1.5,
        borderBottomColor: '#0F172A',
        paddingBottom: 3,
    },
    sectionTitle: {
        fontFamily: 'Helvetica-Bold',
        fontSize: 11,
        color: '#0F172A',
        textTransform: 'uppercase',
    },
    sectionDesc: {
        fontSize: 8.5,
        color: '#64748B',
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
        color: '#0F172A',
    },
    questionText: {
        flex: 1,
        fontFamily: 'Helvetica',
        fontSize: 9.5,
        color: '#1E293B',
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
        borderColor: '#0F172A',
        borderRadius: 2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    alternativaLetter: {
        fontSize: 8,
        fontFamily: 'Helvetica-Bold',
        color: '#0F172A',
    },
    alternativaText: {
        fontSize: 9,
        color: '#1E293B',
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
        color: '#1E293B',
    },
    subIncisoText: {
        flex: 1,
        fontSize: 9,
        color: '#1E293B',
        lineHeight: 1.3,
    },
    dottedLine: {
        borderBottomWidth: 1,
        borderBottomColor: '#94A3B8',
        borderBottomStyle: 'dashed',
        height: 14,
        marginVertical: 1,
    },
    answerBox: {
        borderWidth: 1,
        borderColor: '#CBD5E1',
        borderRadius: 3,
        backgroundColor: '#FAFBFD',
        marginTop: 3,
        marginBottom: 4,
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
        fontSize: 8,
        fontFamily: 'Helvetica-Bold',
        color: '#64748B',
        marginBottom: 4,
        borderBottomWidth: 1,
        borderBottomColor: '#E2E8F0',
        paddingBottom: 2,
    },
    codeText: {
        fontFamily: 'Courier',
        fontSize: 8.5,
        color: '#0F172A',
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
