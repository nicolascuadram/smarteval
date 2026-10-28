import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Auditoría y Validación de Especificaciones PWA', () => {
    const frontendRoot = path.resolve(__dirname, '../..');
    const astroConfigPath = path.join(frontendRoot, 'astro.config.mjs');
    const swPath = path.join(frontendRoot, 'src/sw.js');
    const publicDir = path.join(frontendRoot, 'public');

    describe('1. Web App Manifest y Configuración de AstroPWA', () => {
        it('debe definir AstroPWA con estrategia injectManifest apuntando a src/sw.js', () => {
            expect(fs.existsSync(astroConfigPath)).toBe(true);
            const content = fs.readFileSync(astroConfigPath, 'utf-8');

            expect(content).toContain("strategies: 'injectManifest'");
            expect(content).toContain("srcDir: 'src'");
            expect(content).toContain("filename: 'sw.js'");
            expect(content).toContain("display: 'standalone'");
            expect(content).toContain("theme_color: '#004AC6'");
            expect(content).toContain("background_color: '#F9F9FF'");
            expect(content).toContain("name: 'SmartEval'");
            expect(content).toContain("short_name: 'SmartEval'");
        });

        it('debe registrar íconos 192x192, 512x512 y 512-maskable en el manifiesto', () => {
            const content = fs.readFileSync(astroConfigPath, 'utf-8');

            expect(content).toContain("src: '/pwa-192x192.png'");
            expect(content).toContain("sizes: '192x192'");
            expect(content).toContain("src: '/pwa-512x512.png'");
            expect(content).toContain("sizes: '512x512'");
            expect(content).toContain("src: '/pwa-512-maskable.png'");
            expect(content).toContain("purpose: 'maskable'");
        });

        it('debe contar con los archivos de imagen de los íconos PWA en frontend/public', () => {
            const icon192 = path.join(publicDir, 'pwa-192x192.png');
            const icon512 = path.join(publicDir, 'pwa-512x512.png');
            const iconMaskable = path.join(publicDir, 'pwa-512-maskable.png');

            expect(fs.existsSync(icon192)).toBe(true);
            expect(fs.statSync(icon192).size).toBeGreaterThan(500);

            expect(fs.existsSync(icon512)).toBe(true);
            expect(fs.statSync(icon512).size).toBeGreaterThan(1000);

            expect(fs.existsSync(iconMaskable)).toBe(true);
            expect(fs.statSync(iconMaskable).size).toBeGreaterThan(1000);
        });
    });

    describe('2. Estructura y Manejadores del Service Worker (sw.js)', () => {
        it('debe contener el punto de inyección __WB_MANIFEST y listener fetch pass-through', () => {
            expect(fs.existsSync(swPath)).toBe(true);
            const swContent = fs.readFileSync(swPath, 'utf-8');

            expect(swContent).toContain('self.__WB_MANIFEST');
            expect(swContent).toMatch(/addEventListener\(['"]fetch['"]/);
            expect(swContent).toContain('event.respondWith(fetch(event.request))');
        });

        it('debe implementar el listener de eventos push con extracción de datos y showNotification', () => {
            const swContent = fs.readFileSync(swPath, 'utf-8');

            expect(swContent).toMatch(/addEventListener\(['"]push['"]/);
            expect(swContent).toContain('event.data.json()');
            expect(swContent).toContain('self.registration.showNotification');
            expect(swContent).toContain('/pwa-192x192.png');
            expect(swContent).toContain('tag: tag');
        });

        it('debe implementar el listener notificationclick con cierre, auto-lectura API y foco de ventana', () => {
            const swContent = fs.readFileSync(swPath, 'utf-8');

            expect(swContent).toMatch(/addEventListener\(['"]notificationclick['"]/);
            expect(swContent).toContain('event.notification.close()');
            expect(swContent).toContain('/api/notificaciones/mark-read');
            expect(swContent).toContain('clients.matchAll');
            expect(swContent).toContain('client.focus()');
        });
    });
});
