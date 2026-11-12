export type CategoriaFormatoArchivo =
    | 'pdf'
    | 'document'
    | 'presentation'
    | 'spreadsheet'
    | 'code'
    | 'text'
    | 'image'
    | 'media'
    | 'archive'
    | 'other';

const EXTENSION_CATEGORIES: Record<string, CategoriaFormatoArchivo> = {
    // PDF
    pdf: 'pdf',

    // Documentos Word / Procesadores de texto
    docx: 'document',
    doc: 'document',
    odt: 'document',
    rtf: 'document',

    // Presentaciones PowerPoint
    pptx: 'presentation',
    ppt: 'presentation',
    odp: 'presentation',

    // Hojas de cálculo Excel
    xlsx: 'spreadsheet',
    xls: 'spreadsheet',
    ods: 'spreadsheet',

    // Código fuente y scripts
    py: 'code',
    java: 'code',
    c: 'code',
    cpp: 'code',
    h: 'code',
    hpp: 'code',
    cs: 'code',
    js: 'code',
    ts: 'code',
    jsx: 'code',
    tsx: 'code',
    sql: 'code',
    html: 'code',
    css: 'code',
    r: 'code',
    m: 'code',
    sh: 'code',
    bash: 'code',
    yaml: 'code',
    yml: 'code',
    xml: 'code',
    php: 'code',
    go: 'code',
    rs: 'code',
    kt: 'code',
    swift: 'code',
    json: 'code',

    // Texto plano y estructurado
    txt: 'text',
    md: 'text',
    csv: 'text',
    log: 'text',

    // Imágenes
    png: 'image',
    jpg: 'image',
    jpeg: 'image',
    webp: 'image',
    gif: 'image',
    svg: 'image',
    bmp: 'image',
    tiff: 'image',

    // Audio y Video (Media)
    mp3: 'media',
    wav: 'media',
    ogg: 'media',
    m4a: 'media',
    flac: 'media',
    aac: 'media',
    mp4: 'media',
    webm: 'media',
    avi: 'media',
    mov: 'media',
    mkv: 'media',
    wmv: 'media',

    // Archivos comprimidos
    zip: 'archive',
    rar: 'archive',
    '7z': 'archive',
    tar: 'archive',
    gz: 'archive',
    bz2: 'archive',

    // Binarios / Ejecutables
    exe: 'other',
    bin: 'other',
    iso: 'other',
    dll: 'other',
};

/**
 * Determina la categoría funcional del archivo a partir de su nombre/extensión y tipo MIME.
 */
export function getFileCategory(filename: string, mimeType: string = ''): CategoriaFormatoArchivo {
    const cleanFilename = (filename || '').trim().toLowerCase();
    const cleanMime = (mimeType || '').trim().toLowerCase();

    // 1. Detección por MIME específico
    if (cleanMime === 'application/pdf') return 'pdf';
    if (cleanMime.includes('wordprocessingml') || cleanMime.includes('msword')) return 'document';
    if (cleanMime.includes('presentationml') || cleanMime.includes('powerpoint')) return 'presentation';
    if (cleanMime.includes('spreadsheetml') || cleanMime.includes('excel')) return 'spreadsheet';
    if (cleanMime.startsWith('image/')) return 'image';
    if (cleanMime.startsWith('audio/') || cleanMime.startsWith('video/') || cleanMime.includes('youtube') || cleanMime.includes('vimeo')) {
        return 'media';
    }
    if (
        cleanMime.includes('zip') ||
        cleanMime.includes('tar') ||
        cleanMime.includes('compressed') ||
        cleanMime.includes('7z')
    ) {
        return 'archive';
    }

    // 2. Detección por extensión
    const dotIdx = cleanFilename.lastIndexOf('.');
    if (dotIdx !== -1 && dotIdx < cleanFilename.length - 1) {
        const ext = cleanFilename.slice(dotIdx + 1);
        if (EXTENSION_CATEGORIES[ext]) {
            return EXTENSION_CATEGORIES[ext];
        }
    }

    // 3. Fallback según prefijo MIME
    if (cleanMime.startsWith('text/')) {
        return 'text';
    }

    return 'other';
}

/**
 * Determina si un archivo es apto para ingesta e indexación en el motor vectorial RAG.
 * Whitelist oficial: PDF, DOCX, PPTX, XLSX, Código fuente, Texto plano e Imágenes.
 * Excluye explícitamente audios, videos (locales o externos), comprimidos y binarios.
 */
export function isIndexableFileType(file: { nombre: string; tipo_mime?: string }): boolean {
    const mime = (file.tipo_mime || '').toLowerCase().trim();

    // Exclusión prioritaria de enlaces externos de video o audio/video nativos
    if (mime.includes('youtube') || mime.includes('vimeo') || mime.startsWith('audio/') || mime.startsWith('video/')) {
        return false;
    }

    const category = getFileCategory(file.nombre, file.tipo_mime);

    switch (category) {
        case 'pdf':
        case 'document':
        case 'presentation':
        case 'spreadsheet':
        case 'code':
        case 'text':
        case 'image':
            return true;
        case 'media':
        case 'archive':
        case 'other':
        default:
            return false;
    }
}
