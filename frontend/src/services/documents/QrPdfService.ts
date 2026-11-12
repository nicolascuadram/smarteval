import { PDFDocument } from 'pdf-lib';
import QRCode from 'qrcode';

export type QrCornerPosition = 'TOP_RIGHT' | 'TOP_LEFT' | 'BOTTOM_RIGHT' | 'BOTTOM_LEFT';

export interface QrInjectionOptions {
    position?: QrCornerPosition;
    size?: number;   // Tamaño en puntos (default: 55)
    margin?: number; // Margen respecto al borde de la página (default: 20)
}

export class QrPdfService {
    /**
     * Genera el código QR en formato PNG Data URL de alta resolución.
     */
    static async generateQrDataUrl(url: string): Promise<string> {
        return QRCode.toDataURL(url, {
            errorCorrectionLevel: 'M',
            margin: 1,
            width: 300,
            color: {
                dark: '#000000',
                light: '#FFFFFF',
            },
        });
    }

    /**
     * Inyecta el código QR en la primera página de un documento PDF.
     * @param pdfBytes ArrayBuffer o Uint8Array con los bytes del PDF original.
     * @param evaluationUrl URL completa que contendrá el código QR.
     * @param options Configuración de posición, tamaño y márgenes.
     * @returns Uint8Array con el PDF modificado.
     */
    static async injectQrToPdf(
        pdfBytes: ArrayBuffer | Uint8Array,
        evaluationUrl: string,
        options: QrInjectionOptions = {}
    ): Promise<Uint8Array> {
        const {
            position = 'TOP_RIGHT',
            size = 55,
            margin = 20,
        } = options;

        // 1. Cargar el PDF con pdf-lib
        const pdfDoc = await PDFDocument.load(pdfBytes);
        const pages = pdfDoc.getPages();

        if (pages.length === 0) {
            throw new Error('El documento PDF no contiene páginas.');
        }

        const firstPage = pages[0];
        const { width, height } = firstPage.getSize();

        // 2. Generar el QR en PNG
        const qrDataUrl = await this.generateQrDataUrl(evaluationUrl);
        const qrImage = await pdfDoc.embedPng(qrDataUrl);

        // 3. Calcular coordenadas según la esquina seleccionada
        let x = 0;
        let y = 0;

        switch (position) {
            case 'TOP_RIGHT':
                x = width - margin - size;
                y = height - margin - size;
                break;
            case 'TOP_LEFT':
                x = margin;
                y = height - margin - size;
                break;
            case 'BOTTOM_RIGHT':
                x = width - margin - size;
                y = margin;
                break;
            case 'BOTTOM_LEFT':
                x = margin;
                y = margin;
                break;
            default:
                x = width - margin - size;
                y = height - margin - size;
                break;
        }

        // 4. Dibujar el código QR en la página
        firstPage.drawImage(qrImage, {
            x,
            y,
            width: size,
            height: size,
        });

        // 5. Guardar y retornar bytes
        return await pdfDoc.save();
    }
}
