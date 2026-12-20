"""Genera los iconos de la app: hucha (Lucide piggy-bank) blanca con moneda, sobre azul verdoso.
Uso: pip install cairosvg && python3 tools/make-icons.py"""
import re
import cairosvg

BRAND = '#10A5A5'
# Trazado del icono piggy-bank de Lucide (licencia ISC), el mismo que usa la interfaz.
src = open('src/ui/components/iconPaths.ts', encoding='utf8').read()
piggy = re.search(r"'piggy-bank': \"(.*?)\",", src).group(1).replace('\\"', '"')

def svg(size: int, scale: float, rounded: bool) -> str:
    inner = size * scale
    off = (size - inner) / 2
    r = size * 0.225 if rounded else 0
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {size} {size}">
<rect width="{size}" height="{size}" rx="{r}" fill="{BRAND}"/>
<g transform="translate({off} {off + inner * 0.06}) scale({inner / 24})" fill="none" stroke="#FFFFFF" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">{piggy}<circle cx="11" cy="1.6" r="2.4" fill="#FFB238" stroke="none"/></g>
</svg>'''

# iOS redondea las esquinas por su cuenta: los iconos van cuadrados, sin transparencia.
for name, size, scale in [('icon-192', 192, 0.56), ('icon-512', 512, 0.56), ('icon-512-maskable', 512, 0.46), ('apple-touch-icon', 180, 0.56)]:
    cairosvg.svg2png(bytestring=svg(size, scale, False).encode(), write_to=f'public/icons/{name}.png')
print('ok')
