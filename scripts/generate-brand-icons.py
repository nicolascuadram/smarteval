"""
Script de conveniencia para invocar la generación oficial de assets de marca de SmartEval:
- frontend/public/favicon.svg
- frontend/public/favicon.ico (16, 32, 48, 64 mipmaps)
- frontend/public/pwa-192x192.png
- frontend/public/pwa-512x512.png
- frontend/public/pwa-512-maskable.png

Utiliza el ícono vectorial exacto GraduationCap (Lucide) renderizado con Resvg.
"""
import subprocess
import sys
import os

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
MJS_SCRIPT = os.path.join(SCRIPT_DIR, 'generate-brand-icons.mjs')

def main():
    print(f"Ejecutando generador institucional: node {MJS_SCRIPT}")
    result = subprocess.run(['node', MJS_SCRIPT], cwd=SCRIPT_DIR)
    sys.exit(result.returncode)

if __name__ == '__main__':
    main()
