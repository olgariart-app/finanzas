"""Generador de las ramas 2D de primavera y otoño (0.16.1).

Dibujo plano en SVG con animación interna suave (viento): la rama entera se balancea un poco y
cada flor u hoja se mece con su propio ritmo. Con «reducir movimiento» se queda quieta.
Uso: python3 tools/ramas.py  → escribe src/assets/deco/rama_primavera.svg y rama_otono.svg
"""
import math
import random

W, H = 300, 122  # 10 px de margen arriba para el balanceo


def spline(pts, n=60):
    out = []
    for i in range(len(pts) - 1):
        p0 = pts[max(i - 1, 0)]; p1 = pts[i]; p2 = pts[i + 1]; p3 = pts[min(i + 2, len(pts) - 1)]
        for k in range(n):
            t = k / n; t2 = t * t; t3 = t2 * t
            out.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in (0, 1)))
    out.append(pts[-1])
    return out


def tapered(line, w0, w1):
    """Polígono de un trazo que se estrecha de w0 a w1."""
    left, right = [], []
    n = len(line)
    for i, (x, y) in enumerate(line):
        a = line[max(i - 1, 0)]; b = line[min(i + 1, n - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy) or 1
        nx, ny = -dy / L, dx / L
        w = (w0 + (w1 - w0) * i / (n - 1)) / 2
        left.append((x + nx * w, y + ny * w)); right.append((x - nx * w, y - ny * w))
    pts = left + right[::-1]
    return 'M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in pts) + 'Z'


def build(kind, seed):
    rnd = random.Random(seed)
    main = spline([(W + 6, 16), (250, 20), (196, 32), (140, 48), (86, 62), (40, 72), (10, 76)])
    wood = '#4a3833' if kind == 'primavera' else '#4e3a30'
    paths = [tapered(main, 11, 1.6)]
    twigs = []
    for t, up in [(0.16, -1), (0.3, 1), (0.44, -1), (0.58, 1), (0.72, -1), (0.86, 1)]:
        x, y = main[int(t * (len(main) - 1))]
        L = 26 + rnd.random() * 16
        pts = [(x, y), (x - L * 0.45, y + up * L * 0.45), (x - L * 0.95, y + up * L * 0.55 - 4 * up)]
        tw = spline(pts, 20)
        paths.append(tapered(tw, 3.2, 0.8))
        twigs.append(tw)
    # Puntos donde van flores u hojas: a lo largo de la rama y en las puntas de las ramitas.
    spots = []
    for k in range(15):
        x, y = main[int((0.03 + 0.95 * k / 14) * (len(main) - 1))]
        spots.append((x + rnd.uniform(-4, 4), y + rnd.choice([-1, 1]) * rnd.uniform(4, 8)))
    for tw in twigs:
        for f in (0.55, 0.8, 1.0):
            x, y = tw[int(f * (len(tw) - 1))]
            spots.append((x + rnd.uniform(-3, 3), y + rnd.uniform(-3, 3)))

    css = ['@keyframes sway{0%,100%{transform:rotate(-1.3deg)}50%{transform:rotate(1.6deg)}}',
           '@keyframes flut{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}',
           f'.b{{transform-origin:{W}px 16px;animation:sway 5.5s ease-in-out infinite}}',
           '.f{transform-box:fill-box;animation:flut 3.2s ease-in-out infinite}',
           '@media (prefers-reduced-motion:reduce){.b,.f{animation:none}}']
    body = [f'<g fill="{wood}">' + ''.join(f'<path d="{p}"/>' for p in paths) + '</g>']
    items = []
    if kind == 'primavera':
        shades = [('#f9c4d3', '#fde3ea'), ('#f4a7bf', '#fbd0dc'), ('#f7b6c9', '#fde0e8'), ('#ee93ae', '#f9c6d5')]
        for i, (x, y) in enumerate(spots):
            r = rnd.uniform(6.5, 10)
            d = -rnd.uniform(0, 3.2)
            if i % 6 == 5:  # capullo
                items.append(f'<g class="f" style="transform-origin:50% 100%;animation-delay:{d:.2f}s"><ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{r*0.32:.1f}" ry="{r*0.45:.1f}" fill="#e0567f"/><path d="M{x-r*0.3:.1f},{y+r*0.25:.1f} Q{x:.1f},{y+r*0.65:.1f} {x+r*0.3:.1f},{y+r*0.25:.1f}" fill="#7a8f4a"/></g>')
                continue
            c1, c2 = rnd.choice(shades)
            rot = rnd.uniform(0, 72)
            petals = ''.join(f'<ellipse cx="{x:.1f}" cy="{y - r*0.52:.1f}" rx="{r*0.42:.1f}" ry="{r*0.55:.1f}" transform="rotate({rot + 72*k:.0f} {x:.1f} {y:.1f})" fill="{c1}"/>' for k in range(5))
            inner = f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r*0.5:.1f}" fill="{c2}"/>'
            stam = ''.join(f'<circle cx="{x + math.cos(a)*r*0.32:.1f}" cy="{y + math.sin(a)*r*0.32:.1f}" r="{r*0.08:.2f}" fill="#c2335e"/>' for a in [rnd.uniform(0, 6.28) for _ in range(6)])
            items.append(f'<g class="f" style="transform-origin:50% 50%;animation-delay:{d:.2f}s">{petals}{inner}<circle cx="{x:.1f}" cy="{y:.1f}" r="{r*0.16:.1f}" fill="#d64a74"/>{stam}</g>')
    else:
        cols = ['#e2762b', '#c94a26', '#f0a830', '#b8361f', '#e8952e', '#d65f22']
        for i, (x, y) in enumerate(spots):
            h = rnd.uniform(12, 18); w = h * 0.42
            c = rnd.choice(cols); ang = rnd.uniform(-35, 35)
            d = -rnd.uniform(0, 3.2)
            leaf = (f'M{x:.1f},{y:.1f} C{x+w:.1f},{y+h*0.3:.1f} {x+w*0.6:.1f},{y+h*0.8:.1f} {x:.1f},{y+h:.1f} '
                    f'C{x-w*0.6:.1f},{y+h*0.8:.1f} {x-w:.1f},{y+h*0.3:.1f} {x:.1f},{y:.1f}Z')
            items.append(f'<g class="f" style="transform-origin:50% 0%;animation-delay:{d:.2f}s"><g transform="rotate({ang:.0f} {x:.1f} {y:.1f})">'
                         f'<path d="{leaf}" fill="{c}"/><path d="M{x:.1f},{y+1:.1f} L{x:.1f},{y+h*0.9:.1f}" stroke="#7a3514" stroke-opacity=".45" stroke-width=".8"/></g></g>')
    rnd.shuffle(items)
    body.append(''.join(items))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><style>{"".join(css)}</style>'
            f'<g transform="translate(0 10)"><g class="b">{"".join(body)}</g></g></svg>')


if __name__ == '__main__':
    for kind, seed in (('primavera', 7), ('otono', 11)):
        open(f'src/assets/deco/rama_{kind}.svg', 'w').write(build(kind, seed))
