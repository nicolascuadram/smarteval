import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Auditoría y Validación de Especificaciones PWA Nativa', () => {
    const frontendRoot = path.resolve(__dirname, '../..');
    const publicDir = path.join(frontendRoot, 'public');
    const manifestPath = path.join(publicDir, 'manifest.webmanifest');
    const swPath = path.join(publicDir, 'sw.js');
    const layoutPath = path.join(frontendRoot, 'src/layouts/Layout.astro');

    describe('1. Web App Manifest Estático (public/manifest.webmanifest)', () => {
        it('debe existir y ser un archivo JSON válido con metadatos institucionales', () => {
            expect(fs.existsSync(manifestPath)).toBe(true);
            const raw = fs.readFileSync(manifestPath, 'utf-8');
            const manifest = JSON.parse(raw);

            expect(manifest.name).toBe('SmartEval');
            expect(manifest.short_name).toBe('SmartEval');
            expect(manifest.display).toBe('standalone');
            expect(manifest.theme_color).toBe('#004AC6');
            expect(manifest.background_color).toBe('#F9F9FF');
        });

        it('debe registrar íconos 192x192, 512x512 y 512-maskable en el manifiesto', () => {
            const raw = fs.readFileSync(manifestPath, 'utf-8');
            const manifest = JSON.parse(raw);

            expect(Array.isArray(manifest.icons)).toBe(true);
            expect(manifest.icons).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }),
                    expect.objectContaining({ src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' }),
                    expect.objectContaining({ src: '/pwa-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' })
                ])
            );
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

        it('debe enlazar /manifest.webmanifest y registrar /sw.js de forma nativa en Layout.astro', () => {
            expect(fs.existsSync(layoutPath)).toBe(true);
            const layoutContent = fs.readFileSync(layoutPath, 'utf-8');

            expect(layoutContent).toContain('href="/manifest.webmanifest"');
            expect(layoutContent).toContain('navigator.serviceWorker.register("/sw.js"');
            expect(layoutContent).not.toContain('virtual:pwa-info');
            expect(layoutContent).not.toContain('virtual:pwa-register');
        });
    });

    describe('2. Estructura y Manejadores del Service Worker Nativo (public/sw.js)', () => {
        it('debe ser un Service Worker nativo sin dependencias de Workbox y con listener fetch pass-through', () => {
            expect(fs.existsSync(swPath)).toBe(true);
            const swContent = fs.readFileSync(swPath, 'utf-8');

            expect(swContent).not.toContain('__WB_MANIFEST');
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
