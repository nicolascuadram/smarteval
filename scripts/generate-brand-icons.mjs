import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { Resvg } = require('../frontend/node_modules/@resvg/resvg-js');

const PUBLIC_DIR = path.resolve(__dirname, '../frontend/public');

// Ícono exacto GraduationCap (Lucide Icons) utilizado en toda la interfaz de SmartEval
const CAP_SVG_PATHS = `
    <path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" />
    <path d="M22 10v6" />
    <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />
`.trim();

// 1. SVG para favicon.svg y favicon.ico (Squircle 128x128 con borde redondeado del 25%)
export const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">
    <rect width="128" height="128" rx="32" fill="#004AC6"/>
    <g transform="translate(17, 17) scale(3.9167)" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">
        ${CAP_SVG_PATHS}
    </g>
</svg>`;

// 2. SVG para pwa-512x512.png (Badge institucional squircle centrado con padding sobre fondo transparente)
export const PWA_512_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512" fill="none">
    <rect x="24" y="24" width="464" height="464" rx="116" fill="#004AC6"/>
    <g transform="translate(124, 124) scale(11)" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">
        ${CAP_SVG_PATHS}
    </g>
</svg>`;

// 3. SVG para pwa-192x192.png (Badge institucional 192x192)
export const PWA_192_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 192 192" fill="none">
    <rect x="9" y="9" width="174" height="174" rx="43.5" fill="#004AC6"/>
    <g transform="translate(46.5, 46.5) scale(4.125)" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">
        ${CAP_SVG_PATHS}
    </g>
</svg>`;

// 4. SVG para pwa-512-maskable.png (Full bleed #004AC6 con ícono en safe-zone 80%)
export const PWA_MASKABLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512" fill="none">
    <rect width="512" height="512" fill="#004AC6"/>
    <g transform="translate(124, 124) scale(11)" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">
        ${CAP_SVG_PATHS}
    </g>
</svg>`;

/**
 * Empaqueta un array de buffers PNG en un único archivo binario .ico (formato Windows ICO estándar).
 */
function createIcoFile(pngItems) {
    const count = pngItems.length;
    const headerSize = 6;
    const dirEntrySize = 16;
    let offset = headerSize + count * dirEntrySize;

    const header = Buffer.alloc(headerSize);
    header.writeUInt16LE(0, 0); // Reservado
    header.writeUInt16LE(1, 2); // Tipo 1 = Icono (.ICO)
    header.writeUInt16LE(count, 4); // Número de imágenes

    const entries = [];
    for (const item of pngItems) {
        const entry = Buffer.alloc(dirEntrySize);
        entry.writeUInt8(item.width >= 256 ? 0 : item.width, 0);
        entry.writeUInt8(item.height >= 256 ? 0 : item.height, 1);
        entry.writeUInt8(0, 2); // Paleta (0 = sin paleta)
        entry.writeUInt8(0, 3); // Reservado
        entry.writeUInt16LE(1, 4); // Planos de color
        entry.writeUInt16LE(32, 6); // Bits por pixel (32 bpp RGBA)
        entry.writeUInt32LE(item.buffer.length, 8); // Tamaño del PNG
        entry.writeUInt32LE(offset, 12); // Offset absoluto en el archivo
        entries.push(entry);
        offset += item.buffer.length;
    }

    return Buffer.concat([header, ...entries, ...pngItems.map(p => p.buffer)]);
}

function renderSvgToPng(svgString, targetWidth, targetHeight = targetWidth) {
    const resvg = new Resvg(svgString, {
        fitTo: { mode: 'width', value: targetWidth },
        shapeRendering: 2, // geometricPrecision
        textRendering: 1, // optimizeLegibility
        imageRendering: 0, // optimizeQuality
    });
    return resvg.render().asPng();
}

export function generateAllIcons() {
    console.log('Generando assets de marca oficiales para SmartEval...');

    // 1. favicon.svg
    const faviconSvgPath = path.join(PUBLIC_DIR, 'favicon.svg');
    fs.writeFileSync(faviconSvgPath, FAVICON_SVG.trim() + '\n', 'utf-8');
    console.log(`✓ Generado ${faviconSvgPath}`);

    // 2. pwa-512x512.png
    const pwa512Path = path.join(PUBLIC_DIR, 'pwa-512x512.png');
    const pwa512Buf = renderSvgToPng(PWA_512_SVG, 512);
    fs.writeFileSync(pwa512Path, pwa512Buf);
    console.log(`✓ Generado ${pwa512Path} (${pwa512Buf.length} bytes)`);

    // 3. pwa-192x192.png
    const pwa192Path = path.join(PUBLIC_DIR, 'pwa-192x192.png');
    const pwa192Buf = renderSvgToPng(PWA_192_SVG, 192);
    fs.writeFileSync(pwa192Path, pwa192Buf);
    console.log(`✓ Generado ${pwa192Path} (${pwa192Buf.length} bytes)`);

    // 4. pwa-512-maskable.png
    const maskablePath = path.join(PUBLIC_DIR, 'pwa-512-maskable.png');
    const maskableBuf = renderSvgToPng(PWA_MASKABLE_SVG, 512);
    fs.writeFileSync(maskablePath, maskableBuf);
    console.log(`✓ Generado ${maskablePath} (${maskableBuf.length} bytes)`);

    // 5. favicon.ico (16, 32, 48, 64 px)
    const icoSizes = [16, 32, 48, 64];
    const icoPngs = icoSizes.map(size => ({
        width: size,
        height: size,
        buffer: renderSvgToPng(FAVICON_SVG, size)
    }));
    const icoBuf = createIcoFile(icoPngs);
    const icoPath = path.join(PUBLIC_DIR, 'favicon.ico');
    fs.writeFileSync(icoPath, icoBuf);
    console.log(`✓ Generado ${icoPath} (${icoBuf.length} bytes con mipmaps: ${icoSizes.join(', ')} px)`);

    console.log('\nTodos los assets de marca han sido generados exitosamente con el ícono original GraduationCap.');
}

// Ejecutar si se invoca directamente desde CLI
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
    generateAllIcons();
}
