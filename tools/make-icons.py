"""Genera los iconos de la app (logotipo floral sobre blanco cálido). Uso: python3 tools/make-icons.py"""
import math
from PIL import Image, ImageDraw

BG, PETAL, CENTER = '#FCFBF9', '#CC8B72', '#D8BC7B'

def flower(size: int, scale: float) -> Image.Image:
    s = size * 4
    im = Image.new('RGB', (s, s), BG)
    d = ImageDraw.Draw(im)
    cx = cy = s / 2
    r_off, rx, ry = 0.17 * s * scale, 0.105 * s * scale, 0.15 * s * scale
    for k in range(5):
        a = math.radians(k * 72 - 90)
        px, py = cx + math.cos(a) * r_off, cy + math.sin(a) * r_off
        rot = a + math.pi / 2
        pts = []
        for t in range(90):
            th = 2 * math.pi * t / 90
            ex, ey = rx * math.cos(th), ry * math.sin(th)
            pts.append((px + ex * math.cos(rot) - ey * math.sin(rot), py + ex * math.sin(rot) + ey * math.cos(rot)))
        d.polygon(pts, fill=PETAL)
    c = 0.075 * s * scale
    d.ellipse([cx - c, cy - c, cx + c, cy + c], fill=CENTER)
    return im.resize((size, size), Image.LANCZOS)

for name, size, scale in [('icon-192', 192, 1), ('icon-512', 512, 1), ('icon-512-maskable', 512, 0.78), ('apple-touch-icon', 180, 0.95)]:
    flower(size, scale).save(f'public/icons/{name}.png')
print('ok')
