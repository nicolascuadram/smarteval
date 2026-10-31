"""
Script para generar los assets de marca institucionales de SmartEval:
- frontend/public/favicon.svg
- frontend/public/favicon.ico (16, 32, 48, 64 mipmaps)
- frontend/public/pwa-192x192.png
- frontend/public/pwa-512x512.png
- frontend/public/pwa-512-maskable.png

Basado en el Gorro de Graduación institucional sobre fondo Azul Académico UTalca (#004AC6).
"""
import os
import math
from PIL import Image, ImageDraw

PUBLIC_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'frontend', 'public'))

# 1. Generar frontend/public/favicon.svg
SVG_FAVICON_CONTENT = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">
    <rect width="128" height="128" rx="32" fill="#004AC6"/>
    <g transform="translate(16, 16) scale(4)" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/>
        <path d="M22 10v6"/>
        <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>
    </g>
</svg>
"""

svg_path = os.path.join(PUBLIC_DIR, 'favicon.svg')
with open(svg_path, 'w', encoding='utf-8') as f:
    f.write(SVG_FAVICON_CONTENT.strip() + '\n')
print(f"Generated {svg_path}")

# 2. Generar PNGs y ICO mediante supersampling 4x con Pillow
def render_brand_image(target_size, is_maskable=False):
    scale = 4
    canvas_size = target_size * scale
    
    if is_maskable:
        # PWA Maskable: full bleed background en Azul Académico UTalca
        img = Image.new('RGBA', (canvas_size, canvas_size), '#004AC6')
        draw = ImageDraw.Draw(img)
        # La zona segura (safe-zone) es el círculo central del 80% (diámetro = 0.8 * canvas_size)
        # Ajustamos el icono de 24x24 a ~60% del canvas para total seguridad dentro del círculo
        icon_scale = canvas_size * 0.58 / 24.0
        offset_x = (canvas_size - 24 * icon_scale) / 2
        offset_y = (canvas_size - 24 * icon_scale) / 2
        cap_color = '#FFFFFF'
    else:
        # Standard icon: Fondo transparente con squircle badge institucional #004AC6
        img = Image.new('RGBA', (canvas_size, canvas_size), (0, 0, 0, 0))
        draw = ImageDraw.Draw(img)
        pad = canvas_size * 0.05
        radius = canvas_size * 0.24
        draw.rounded_rectangle([pad, pad, canvas_size - pad, canvas_size - pad], radius=radius, fill='#004AC6')
        icon_scale = (canvas_size - 2 * pad) * 0.65 / 24.0
        offset_x = (canvas_size - 24 * icon_scale) / 2
        offset_y = (canvas_size - 24 * icon_scale) / 2
        cap_color = '#FFFFFF'

    def pt(x, y):
        return (offset_x + x * icon_scale, offset_y + y * icon_scale)

    line_w = int(max(1, round(1.85 * icon_scale)))

    # Arco inferior de la cofia académica
    arc_box = [offset_x + 6 * icon_scale, offset_y + 10 * icon_scale, offset_x + 18 * icon_scale, offset_y + 22 * icon_scale]
    draw.arc(arc_box, start=0, end=180, fill=cap_color, width=line_w)
    draw.line([pt(6, 12.5), pt(6, 16)], fill=cap_color, width=line_w)
    draw.line([pt(18, 12.5), pt(18, 16)], fill=cap_color, width=line_w)

    # Rombo superior del birrete (relleno opaco con el azul de fondo para ocluir líneas posteriores)
    diamond = [pt(12, 5.2), pt(21.4, 10.0), pt(12, 14.8), pt(2.6, 10.0)]
    draw.polygon(diamond, fill='#004AC6', outline=cap_color, width=line_w)

    # Borla lateral (tassel)
    draw.line([pt(22, 10), pt(22, 16.5)], fill=cap_color, width=line_w)
    bead_r = line_w * 0.95
    bx, by = pt(22, 16.5)
    draw.ellipse([bx - bead_r, by - bead_r, bx + bead_r, by + bead_r], fill=cap_color)

    # Downsampling Lanczos de alta fidelidad
    res = img.resize((target_size, target_size), Image.Resampling.LANCZOS)
    return res

# Generar pwa-192x192.png
img_192 = render_brand_image(192, is_maskable=False)
pwa_192_path = os.path.join(PUBLIC_DIR, 'pwa-192x192.png')
img_192.save(pwa_192_path, format='PNG')
print(f"Generated {pwa_192_path} ({os.path.getsize(pwa_192_path)} bytes)")

# Generar pwa-512x512.png
img_512 = render_brand_image(512, is_maskable=False)
pwa_512_path = os.path.join(PUBLIC_DIR, 'pwa-512x512.png')
img_512.save(pwa_512_path, format='PNG')
print(f"Generated {pwa_512_path} ({os.path.getsize(pwa_512_path)} bytes)")

# Generar pwa-512-maskable.png
img_maskable = render_brand_image(512, is_maskable=True)
pwa_maskable_path = os.path.join(PUBLIC_DIR, 'pwa-512-maskable.png')
img_maskable.save(pwa_maskable_path, format='PNG')
print(f"Generated {pwa_maskable_path} ({os.path.getsize(pwa_maskable_path)} bytes)")

# Generar favicon.ico con múltiples tamaños (16, 32, 48, 64)
img_ico_base = render_brand_image(64, is_maskable=False)
ico_path = os.path.join(PUBLIC_DIR, 'favicon.ico')
img_ico_base.save(ico_path, format='ICO', sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])
print(f"Generated {ico_path} ({os.path.getsize(ico_path)} bytes)")

print("Todos los assets de marca han sido generados exitosamente.")
