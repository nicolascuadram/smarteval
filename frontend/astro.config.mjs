// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import node from '@astrojs/node';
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
    react()
  ]
});
