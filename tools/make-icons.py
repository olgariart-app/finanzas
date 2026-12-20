"""Genera el icono de la app: hucha marfil con volumen suave y moneda dorada sobre un
degradado turquesa-lavanda. Escribe public/icons/logo.svg (fuente única, la usa también la
cabecera de la app) y los PNG para iOS y la PWA.

Uso: pip install cairosvg shapely && python3 tools/make-icons.py
"""
import cairosvg
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union
from shapely import affinity

S = 1024  # lienzo


def ellipse(cx, cy, rx, ry, rot=0):
    e = affinity.scale(Point(0, 0).buffer(1, 128), rx, ry)
    return affinity.translate(affinity.rotate(e, rot, origin=(0, 0)), cx, cy)


def rounded_box(x0, y0, x1, y1, r):
    return box(x0 + r, y0 + r, x1 - r, y1 - r).buffer(r, 32)


def path(geom):
    polys = [geom] if geom.geom_type == 'Polygon' else list(geom.geoms)
    out = []
    for p in polys:
        pts = list(p.exterior.coords)
        out.append('M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in pts) + ' Z')
    return ' '.join(out)


# --- Silueta del cerdito (mira a la derecha), una sola forma para que el volumen sea continuo
body = ellipse(486, 586, 262, 196)
head = ellipse(676, 538, 150, 140)
legs = [rounded_box(330, 690, 412, 806, 34), rounded_box(560, 690, 642, 806, 34)]
ear = Polygon([(640, 408), (700, 330), (742, 430)]).buffer(26, 32)
pig = unary_union([body, head, ear, *legs]).buffer(10, 32).buffer(-10, 32)  # suaviza uniones
minx, miny, maxx, maxy = pig.bounds
pig_w = maxx - minx
# Centrar: el cerdito y la moneda forman el conjunto
pig = affinity.translate(pig, (S - pig_w) / 2 - minx - 22, 40)
dx = (S - pig_w) / 2 - minx - 22
dy = 40

def T(x, y):
    return x + dx, y + dy

snout = ellipse(*T(800, 556), 46, 58)
ear_inner = affinity.translate(Polygon([(662, 410), (700, 362), (724, 428)]).buffer(10, 32), dx, dy)
eye = T(724, 500)
slot = T(470, 412)
tail = [T(226, 560), T(188, 540), T(196, 506), T(226, 520)]
coin = T(470, 236)

svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#4FD1CB"/>
      <stop offset="0.55" stop-color="#7FB6E8"/>
      <stop offset="1" stop-color="#A88CF2"/>
    </linearGradient>
    <radialGradient id="cream" cx="0.12" cy="0.92" r="0.5">
      <stop offset="0" stop-color="#FFEFCF" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#FFF3DA" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow" cx="0.3" cy="0.25" r="0.7">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.35"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="ivory" cx="0.36" cy="0.26" r="0.82">
      <stop offset="0" stop-color="#FFFFFF"/>
      <stop offset="0.45" stop-color="#FDF9F1"/>
      <stop offset="0.85" stop-color="#EEE5D6"/>
      <stop offset="1" stop-color="#E2D7C5"/>
    </radialGradient>
    <linearGradient id="underside" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0.55" stop-color="#B7A6C9" stop-opacity="0"/>
      <stop offset="1" stop-color="#9C8DB8" stop-opacity="0.38"/>
    </linearGradient>
    <radialGradient id="snoutFill" cx="0.4" cy="0.35" r="0.8">
      <stop offset="0" stop-color="#FFFFFF"/>
      <stop offset="1" stop-color="#EBDDD0"/>
    </radialGradient>
    <radialGradient id="shadow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#3B3F8A" stop-opacity="0.32"/>
      <stop offset="1" stop-color="#3B3F8A" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="gold" cx="0.35" cy="0.3" r="0.8">
      <stop offset="0" stop-color="#FFE7A3"/>
      <stop offset="0.5" stop-color="#F7C44F"/>
      <stop offset="1" stop-color="#E29E26"/>
    </radialGradient>
    <clipPath id="pigClip"><path d="{path(pig)}"/></clipPath>
  </defs>
  <rect width="{S}" height="{S}" rx="ROUND" fill="url(#bg)"/>
  <rect width="{S}" height="{S}" rx="ROUND" fill="url(#cream)"/>
  <rect width="{S}" height="{S}" rx="ROUND" fill="url(#glow)"/>
  <ellipse cx="{S/2 - 4}" cy="{T(0, 830)[1]}" rx="300" ry="44" fill="url(#shadow)"/>
  <path d="M{tail[0][0]:.0f} {tail[0][1]:.0f} C{tail[1][0]:.0f} {tail[1][1]:.0f} {tail[2][0]:.0f} {tail[2][1]:.0f} {tail[3][0]:.0f} {tail[3][1]:.0f}" fill="none" stroke="#EFE6D7" stroke-width="22" stroke-linecap="round"/>
  <path d="{path(pig)}" fill="url(#ivory)"/>
  <g clip-path="url(#pigClip)">
    <rect x="0" y="0" width="{S}" height="{S}" fill="url(#underside)"/>
    <ellipse cx="{T(430, 470)[0]}" cy="{T(430, 470)[1]}" rx="170" ry="70" fill="#FFFFFF" opacity="0.55"/>
  </g>
  <path d="{path(ear_inner)}" fill="#F2DCD3"/>
  <path d="M{slot[0] - 62:.0f} {slot[1]:.0f} Q{slot[0]:.0f} {slot[1] - 18:.0f} {slot[0] + 62:.0f} {slot[1]:.0f}" fill="none" stroke="#D9CBB8" stroke-width="14" stroke-linecap="round"/>
  <ellipse cx="{snout.centroid.x:.0f}" cy="{snout.centroid.y:.0f}" rx="46" ry="58" fill="url(#snoutFill)"/>
  <ellipse cx="{snout.centroid.x - 14:.0f}" cy="{snout.centroid.y - 4:.0f}" rx="7" ry="11" fill="#CDB9AC"/>
  <ellipse cx="{snout.centroid.x + 14:.0f}" cy="{snout.centroid.y - 4:.0f}" rx="7" ry="11" fill="#CDB9AC"/>
  <circle cx="{eye[0]:.0f}" cy="{eye[1]:.0f}" r="13" fill="#4B4560"/>
  <circle cx="{eye[0] + 4:.0f}" cy="{eye[1] - 5:.0f}" r="4" fill="#FFFFFF" opacity="0.8"/>
  <ellipse cx="{coin[0] + 12:.0f}" cy="{coin[1]:.0f}" rx="70" ry="80" fill="#C9831B"/>
  <ellipse cx="{coin[0]:.0f}" cy="{coin[1]:.0f}" rx="70" ry="80" fill="url(#gold)"/>
  <ellipse cx="{coin[0]:.0f}" cy="{coin[1]:.0f}" rx="48" ry="57" fill="none" stroke="#FFF0C2" stroke-opacity="0.7" stroke-width="8"/>
  <path d="M{coin[0] - 40:.0f} {coin[1] - 40:.0f} Q{coin[0] - 20:.0f} {coin[1] - 66:.0f} {coin[0] + 14:.0f} {coin[1] - 66:.0f}" fill="none" stroke="#FFFFFF" stroke-opacity="0.85" stroke-width="10" stroke-linecap="round"/>
</svg>'''

logo = svg.replace('rx="ROUND"', 'rx="230"')
open('public/icons/logo.svg', 'w').write(logo)
# iOS y Android recortan las esquinas por su cuenta: los PNG van cuadrados y sin transparencia.
square = svg.replace(' rx="ROUND"', '')
for name, size in [('icon-192', 192), ('icon-512', 512), ('apple-touch-icon', 180)]:
    cairosvg.svg2png(bytestring=square.encode(), write_to=f'public/icons/{name}.png', output_width=size, output_height=size)
# Versión «maskable»: el dibujo más pequeño para que no se recorte en Android.
mask = square.replace(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}">', f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-120 -120 {S + 240} {S + 240}"><rect x="-120" y="-120" width="{S + 240}" height="{S + 240}" fill="#7FB6E8"/>', 1)
cairosvg.svg2png(bytestring=mask.encode(), write_to='public/icons/icon-512-maskable.png', output_width=512, output_height=512)
cairosvg.svg2png(bytestring=logo.encode(), write_to='/tmp/logo-preview.png', output_width=512, output_height=512)
print('ok')
