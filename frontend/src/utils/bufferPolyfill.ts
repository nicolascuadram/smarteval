import { Buffer } from 'buffer';

// Polyfill global Buffer y global en entornos de navegador (Vite / Rollup)
// requerido por @react-pdf/renderer (fontkit, pdfkit, zlib)
if (typeof window !== 'undefined') {
    if (!(window as any).Buffer) {
        (window as any).Buffer = Buffer;
    }
    if (!(window as any).global) {
        (window as any).global = window;
    }
}

export { Buffer };
