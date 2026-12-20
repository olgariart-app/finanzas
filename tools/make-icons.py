"""Genera el icono de la app a partir del diseño elegido por Olga (hucha blanca mirando a la
izquierda, moneda dorada encima, fondo turquesa-lavanda con un toque crema).
Escribe public/icons/logo.svg (fuente única, también la usa la cabecera) y los PNG.

Uso: pip install cairosvg shapely && python3 tools/make-icons.py
"""
import cairosvg
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union
from shapely import affinity

S = 1024


def ellipse(cx, cy, rx, ry):
    return affinity.translate(affinity.scale(Point(0, 0).buffer(1, 128), rx, ry), cx, cy)


def rounded_box(x0, y0, x1, y1, r):
    return box(x0 + r, y0 + r, x1 - r, y1 - r).buffer(r, 32)


def path(geom):
    polys = [geom] if geom.geom_type == 'Polygon' else list(geom.geoms)
    return ' '.join('M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in p.exterior.coords) + ' Z' for p in polys)


# Silueta (mira a la izquierda): cuerpo, cabeza, hocico, oreja y patas en una sola forma.
body = ellipse(590, 618, 282, 242)
head = ellipse(414, 600, 160, 150)
snout = rounded_box(226, 562, 330, 700, 34)
ear = Polygon([(336, 520), (342, 386), (446, 466)]).buffer(20, 32)
legs = [rounded_box(392, 760, 504, 898, 30), rounded_box(672, 760, 784, 898, 30)]
pig = unary_union([body, head, snout, ear, *legs]).buffer(10, 32).buffer(-10, 32)
OX = -34  # centra el conjunto en el icono

svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0.2" x2="1" y2="0.8">
      <stop offset="0" stop-color="#8FE1D5"/>
      <stop offset="0.5" stop-color="#DDF0F3"/>
      <stop offset="1" stop-color="#CFC6F8"/>
    </linearGradient>
    <radialGradient id="mint" cx="0.12" cy="0.5" r="0.55">
      <stop offset="0" stop-color="#6FD8C6" stop-opacity="0.9"/>
      <stop offset="1" stop-color="#6FD8C6" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="lav" cx="0.98" cy="0.42" r="0.6">
      <stop offset="0" stop-color="#B3A6F6" stop-opacity="0.75"/>
      <stop offset="1" stop-color="#AE9FF5" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="cream" cx="0.55" cy="1.02" r="0.5">
      <stop offset="0" stop-color="#F5F0DF" stop-opacity="0.95"/>
      <stop offset="1" stop-color="#F5F0DF" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="light" cx="0.55" cy="0.08" r="0.5">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.6"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="pigFill" x1="0" y1="0" x2="1" y2="0.3">
      <stop offset="0" stop-color="#FFFFFF"/>
      <stop offset="0.55" stop-color="#FBFAFF"/>
      <stop offset="1" stop-color="#E3DEF9"/>
    </linearGradient>
    <linearGradient id="pigShade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0.6" stop-color="#C9C2EE" stop-opacity="0"/>
      <stop offset="1" stop-color="#C9C2EE" stop-opacity="0.35"/>
    </linearGradient>
    <radialGradient id="coin" cx="0.38" cy="0.32" r="0.75">
      <stop offset="0" stop-color="#FBE29A"/>
      <stop offset="1" stop-color="#F3C863"/>
    </radialGradient>
    <radialGradient id="shadow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#5D63B8" stop-opacity="0.22"/>
      <stop offset="1" stop-color="#5D63B8" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="pigClip"><path d="{path(pig)}"/></clipPath>
  </defs>
  <rect width="{S}" height="{S}" rx="ROUND" fill="url(#bg)"/>
  <rect width="{S}" height="{S}" rx="ROUND" fill="url(#mint)"/>
  <rect width="{S}" height="{S}" rx="ROUND" fill="url(#lav)"/>
  <rect width="{S}" height="{S}" rx="ROUND" fill="url(#cream)"/>
  <rect width="{S}" height="{S}" rx="ROUND" fill="url(#light)"/>
  <g transform="translate({OX} 0)">
  <ellipse cx="590" cy="906" rx="290" ry="38" fill="url(#shadow)"/>
  <path d="{path(pig)}" fill="url(#pigFill)"/>
  <g clip-path="url(#pigClip)"><rect width="{S}" height="{S}" fill="url(#pigShade)"/></g>
  <path d="M620 448 Q668 418 714 458 Q720 476 702 480 Q668 452 632 472 Q610 468 620 448 Z" fill="#A9B3EE"/>
  <circle cx="420" cy="574" r="28" fill="#3E9A9A"/>
  <circle cx="540" cy="252" r="90" fill="url(#coin)"/>
  <circle cx="540" cy="252" r="52" fill="#F0C561" opacity="0.55"/>
  </g>
</svg>'''

logo = svg.replace('rx="ROUND"', 'rx="230"')
open('public/icons/logo.svg', 'w').write(logo)
# iOS y Android recortan las esquinas por su cuenta: los PNG van cuadrados y sin transparencia.
square = svg.replace(' rx="ROUND"', '')
for name, size in [('icon-192', 192), ('icon-512', 512), ('apple-touch-icon', 180)]:
    cairosvg.svg2png(bytestring=square.encode(), write_to=f'public/icons/{name}.png', output_width=size, output_height=size)
# «Maskable» (Android): el dibujo más pequeño para que no se recorte.
mask = square.replace(f'viewBox="0 0 {S} {S}">', f'viewBox="-120 -120 {S + 240} {S + 240}"><rect x="-120" y="-120" width="{S + 240}" height="{S + 240}" fill="#D3ECF1"/>', 1)
cairosvg.svg2png(bytestring=mask.encode(), write_to='public/icons/icon-512-maskable.png', output_width=512, output_height=512)
cairosvg.svg2png(bytestring=logo.encode(), write_to='/tmp/logo-preview.png', output_width=600, output_height=600)
print('ok')
