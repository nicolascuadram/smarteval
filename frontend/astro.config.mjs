// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import node from '@astrojs/node';
import AstroPWA from '@vite-pwa/astro';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// https://astro.build/config
export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  security: {
    checkOrigin: false
  },
  vite: {
    envDir: path.resolve(__dirname, '..'),
    plugins: [tailwindcss()],
    optimizeDeps: {
      include: ['html5-qrcode', 'pdf-lib', 'qrcode', 'buffer']
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('@react-pdf/renderer') || id.includes('pdfjs-dist')) {
                return 'vendor-pdf';
              }
              if (id.includes('html5-qrcode') || id.includes('qrcode')) {
                return 'vendor-qr';
              }
            }
          }
        }
      }
    }
  },
  integrations: [
    react(),
    AstroPWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.js',
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      devOptions: {
        enabled: true,
        type: 'module'
      },
      injectManifest: {
        globPatterns: []
      },
      manifest: {
        name: 'SmartEval',
        short_name: 'SmartEval',
        description: 'Gestión y distribución ágil de documentos e instrumentos de evaluación.',
        start_url: '/',
        display: 'standalone',
        lang: 'es-ES',
        background_color: '#F9F9FF',
        theme_color: '#004AC6',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: '/pwa-512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      }
    })
  ]
});
