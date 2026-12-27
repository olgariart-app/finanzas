"""Generador de las ramas 2D de primavera y otoño (0.16.3).

Dibujo plano en SVG, con animación interna suave (viento): la rama entera se balancea un poco y
cada flor u hoja se mece con su propio ritmo. Con «reducir movimiento» se queda quieta.
- Primavera: rama de cerezo en flor tupida; flores de cinco pétalos con la muesca en la punta,
  degradado de blanco a rosa, centro rosado y estambres; capullos y hojitas tiernas.
- Otoño: rama de arce con hojas palmeadas de cinco lóbulos en rojos, naranjas y amarillos, con
  nervios y un poco de transparencia (aire de acuarela).
Uso: python3 tools/ramas.py  → escribe src/assets/deco/rama_primavera.svg y rama_otono.svg
"""
import math
import random

W, H = 300, 150
TOP = 10  # margen arriba para el balanceo


def spline(pts, n=40):
    out = []
    for i in range(len(pts) - 1):
        p0 = pts[max(i - 1, 0)]; p1 = pts[i]; p2 = pts[i + 1]; p3 = pts[min(i + 2, len(pts) - 1)]
        for k in range(n):
            t = k / n; t2 = t * t; t3 = t2 * t
            out.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in (0, 1)))
    out.append(pts[-1])
    return out


def tapered(line, w0, w1, rnd=None):
    left, right = [], []
    n = len(line)
    for i, (x, y) in enumerate(line):
        a = line[max(i - 1, 0)]; b = line[min(i + 1, n - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy) or 1
        nx, ny = -dy / L, dx / L
        w = (w0 + (w1 - w0) * i / (n - 1)) / 2
        j = (rnd.uniform(-0.12, 0.12) * w) if rnd else 0  # corteza algo irregular
        left.append((x + nx * (w + j), y + ny * (w + j))); right.append((x - nx * (w - j), y - ny * (w - j)))
    pts = left + right[::-1]
    return 'M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in pts) + 'Z'


def at(line, t):
    return line[int(max(0, min(1, t)) * (len(line) - 1))]


def frame(css, body):
    style = ''.join(css + ['@keyframes sway{0%,100%{transform:rotate(-1.3deg)}50%{transform:rotate(1.6deg)}}',
                           '@keyframes flut{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg)}}',
                           f'.b{{transform-origin:{W}px 16px;animation:sway 5.5s ease-in-out infinite}}',
                           '.f{transform-box:fill-box;animation:flut 3.4s ease-in-out infinite}',
                           '@media (prefers-reduced-motion:reduce){.b,.f{animation:none}}'])
    return (f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 {W} {H}">'
            f'<style>{style}</style>{body[0]}<g transform="translate(0 {TOP})"><g class="b">{body[1]}</g></g></svg>')


def tree(rnd, color):
    """Dos ramas que entran por la derecha (una principal y otra más pequeña por encima) con
    ramitas y, en estas, ramitas más finas. Devuelve el dibujo de la madera y los sitios para
    flores u hojas: (x, y, peso), donde las puntas pesan más que los nudos."""
    main = spline([(W + 8, 44), (262, 48), (222, 55), (180, 64), (136, 75), (92, 85), (50, 93), (14, 98)])
    upper = spline([(W + 8, 8), (270, 10), (238, 16), (206, 26), (176, 30), (150, 30)])
    shapes = [(main, 10, 1.4), (upper, 5.5, 1.0)]
    spots = []

    def twig(line, t, side, L, w):
        (x, y) = at(line, t); (x2, y2) = at(line, min(1, t + 0.02))
        down = side < 0  # la rama avanza hacia la izquierda: girar en negativo la lleva hacia abajo
        ang = math.atan2(y2 - y, x2 - x) + side * math.radians(rnd.uniform(22, 38) if down else rnd.uniform(35, 60))
        if down:
            L *= 0.7
        pts = [(x, y)]
        for k in (1, 2, 3):
            ang += side * math.radians(rnd.uniform(-6, 8))
            nx, ny = pts[-1][0] + math.cos(ang) * L / 3, pts[-1][1] + math.sin(ang) * L / 3
            ny = min(ny, H - TOP - 16)  # nada se sale por abajo
            pts.append((nx, max(ny, 4)))
        tw = spline(pts, 10)
        shapes.append((tw, w, 0.5))
        return tw

    for line, n, L0, w0 in ((main, 7, 42, 2.8), (upper, 4, 27, 2.0)):
        for i in range(n):
            t = 0.1 + 0.85 * i / n + rnd.uniform(-0.03, 0.03)
            side = 1 if i % 2 else -1
            tw = twig(line, t, side, L0 * rnd.uniform(0.75, 1.1), w0 * (1 - t * 0.45))
            spots.append((*tw[-1], 1.0))
            spots.append((*at(tw, 0.55), 0.6))
            # ramita más fina que sale de la ramita
            if rnd.random() < 0.8:
                st = twig(tw, rnd.uniform(0.35, 0.6), -side, L0 * rnd.uniform(0.35, 0.5), w0 * 0.45)
                spots.append((*st[-1], 0.9))
        spots += [(*at(line, f), 0.5) for f in (0.03, 0.97)]
        # nudos a lo largo de la rama (flores u hojas sueltas)
        spots += [(*at(line, 0.06 + 0.9 * k / 9), 0.4) for k in range(10)]
    g = f'<g fill="{color}">' + ''.join(f'<path d="{tapered(l, a, b, rnd)}"/>' for l, a, b in shapes) + '</g>'
    return g, spots


# ---------------------------------------------------------------- primavera
PETAL = 'M0,0 C-0.5,-0.18 -0.6,-0.72 -0.26,-1 Q-0.12,-1.06 0,-0.9 Q0.12,-1.06 0.26,-1 C0.6,-0.72 0.5,-0.18 0,0Z'


def spring():
    rnd = random.Random(21)
    g, spots = tree(rnd, '#4b3530')
    defs = ['<defs>']
    tones = [('#ffffff', '#f7c6d4', '#e98aa6'), ('#fff7f9', '#f9d2de', '#ee9db4'), ('#ffffff', '#fbdbe5', '#f2a9bf'), ('#fdeef3', '#f4b3c7', '#df7697')]
    for i, (a, b, c) in enumerate(tones):
        defs.append(f'<radialGradient id="p{i}" cx="0" cy="0" r="1.05" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="{c}"/><stop offset=".35" stop-color="{b}"/><stop offset="1" stop-color="{a}"/></radialGradient>')
    defs.append(f'<path id="pt" d="{PETAL}" stroke="#e7a2b6" stroke-width=".03"/>')
    st = ''.join(f'<path d="M0,0 L{math.cos(a) * 0.42:.2f},{math.sin(a) * 0.42:.2f}"/>' for a in [k * 0.52 for k in range(12)])
    dots = ''.join(f'<circle cx="{math.cos(a) * 0.44:.2f}" cy="{math.sin(a) * 0.44:.2f}" r=".055"/>' for a in [k * 0.52 for k in range(12)])
    defs.append(f'<g id="st"><circle r=".2" fill="#d2557c" opacity=".85"/><g stroke="#d9668a" stroke-width=".05">{st}</g><g fill="#f2c14e">{dots}</g></g>')
    defs.append('</defs>')

    def flower(x, y, r, tone, rot, tilt, d):
        petals = f'<g fill="url(#p{tone})">' + ''.join(f'<use xlink:href="#pt" href="#pt" transform="rotate({rot + 72 * k + rnd.uniform(-6, 6):.0f})"/>' for k in range(5)) + '</g>'
        stam = f'<use xlink:href="#st" href="#st" transform="rotate({rnd.uniform(0, 30):.0f})"/>'
        inner = ''
        return (f'<g class="f" style="transform-origin:50% 50%;animation-delay:{d:.2f}s"><g transform="translate({x:.1f} {y:.1f}) rotate({tilt[0]:.0f}) scale({r:.2f} {r * tilt[1]:.2f})">'
                f'{petals}{inner}{stam}</g></g>')

    def bud(x, y, r, ang, d):
        return (f'<g class="f" style="transform-origin:50% 100%;animation-delay:{d:.2f}s"><g transform="translate({x:.1f} {y:.1f}) rotate({ang:.0f}) scale({r:.2f})">'
                '<path d="M0,0.15 C-0.45,-0.2 -0.35,-0.95 0,-1.05 C0.35,-0.95 0.45,-0.2 0,0.15Z" fill="#ea7d9d"/>'
                '<path d="M0,-0.1 C-0.15,-0.4 -0.1,-0.85 0,-0.95" stroke="#f6b5c8" stroke-width=".12" fill="none"/>'
                '<path d="M-0.38,0.05 Q0,-0.45 0.38,0.05 Q0,0.3 -0.38,0.05Z" fill="#7d9a4c"/></g></g>')

    def leafling(x, y, r, ang):
        return (f'<g transform="translate({x:.1f} {y:.1f}) rotate({ang:.0f}) scale({r:.2f})"><path d="M0,0 C0.35,-0.25 0.32,-0.8 0,-1.1 C-0.32,-0.8 -0.35,-0.25 0,0Z" fill="#8fb35a"/>'
                '<path d="M0,0 L0,-0.95" stroke="#6f8f3f" stroke-width=".06"/></g>')

    items = []
    # Racimos en las puntas de las ramitas; en los nudos, alguna flor suelta. Deja ver la madera.
    for x, y, wgt in spots:
        if wgt < 0.5 and rnd.random() < 0.3:
            continue
        n = rnd.choice([3, 3, 4]) if wgt >= 0.9 else rnd.choice([1, 2, 2])
        for j in range(n):
            ox, oy = rnd.uniform(-6, 6), rnd.uniform(-6, 5)
            r = rnd.uniform(5.8, 8.2) * (1 if wgt >= 0.9 else 0.9)
            tilt = (rnd.uniform(0, 360), rnd.uniform(0.6, 1.0))
            items.append((rnd.random(), flower(x + ox, y + oy, r, rnd.randrange(len(tones)), rnd.uniform(0, 72), tilt, -rnd.uniform(0, 3.4))))
        if rnd.random() < 0.5:
            items.append((rnd.random(), bud(x + rnd.uniform(-8, 8), y + rnd.uniform(-8, -3), rnd.uniform(3, 4.2), rnd.uniform(-40, 40), -rnd.uniform(0, 3.4))))
        if rnd.random() < 0.35:
            items.append((rnd.random() * 0.3, leafling(x + rnd.uniform(-5, 5), y + rnd.uniform(-4, 4), rnd.uniform(4, 6), rnd.uniform(-70, 70))))
    items.sort()
    return frame([], (''.join(defs), g + ''.join(i for _, i in items)))


# ---------------------------------------------------------------- otoño
def maple_path():
    """Hoja de arce de cinco lóbulos, base en (0,0) y punta hacia arriba (y negativa), tamaño ~1."""
    pts = []
    lobes = [(-90, 1.0), (-38, 0.85), (-142, 0.85), (15, 0.55), (165, 0.55)]
    N = 240
    for i in range(N):
        a = -180 + 360 * i / N
        r = 0.32
        for ang, L in lobes:
            dd = (a - ang + 540) % 360 - 180
            r = max(r, L * max(0, 1 - abs(dd) / 44) ** 0.75)
        # dientes
        r *= 1 + 0.06 * (1 if (i // 4) % 2 else -1) * (r > 0.3)
        pts.append((r * math.cos(math.radians(a)), r * math.sin(math.radians(a)) * 0.95 + 0.05))
    return 'M' + ' L'.join(f'{x:.3f},{y:.3f}' for x, y in pts) + 'Z'


def autumn():
    rnd = random.Random(33)
    g, spots = tree(rnd, '#4f3328')
    grads = [('#c3241a', '#f06a2a'), ('#e5511f', '#f9b03a'), ('#f08a24', '#fbd45a'), ('#b51d18', '#e8492a'), ('#e86a23', '#f7c046'), ('#d23a1d', '#f39233')]
    defs = ['<defs>', f'<path id="mp" d="{maple_path()}"/>']
    for i, (a, b) in enumerate(grads):
        defs.append(f'<linearGradient id="m{i}" x1="0" y1="0" x2="0" y2="-1" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient>')
    defs.append('</defs>')
    veins = ''.join(f'<path d="M0,0.05 L{0.82 * math.cos(math.radians(a)):.2f},{0.82 * math.sin(math.radians(a)):.2f}" stroke="#7b2410" stroke-opacity=".35" stroke-width=".035"/>' for a in (-90, -35, -145, 20, 160))

    def leaf(x, y, s, ang, d):
        k = rnd.randrange(len(grads))
        op = rnd.uniform(0.82, 0.97)
        return (f'<g class="f" style="transform-origin:50% 0%;animation-delay:{d:.2f}s"><g transform="translate({x:.1f} {y:.1f}) rotate({ang:.0f})">'
                f'<path d="M0,0 L0,{s * 0.35:.1f}" stroke="#6b3a1f" stroke-width=".8"/>'
                f'<g transform="translate(0 {s * 0.35:.1f}) rotate(180) scale({s:.1f})" opacity="{op:.2f}"><use xlink:href="#mp" href="#mp" fill="url(#m{k})"/>{veins}</g></g></g>')

    items = []
    # Hojas sueltas y separadas: una en cada punta y en algunos nudos, colgando de su rabillo.
    for x, y, wgt in spots:
        if wgt < 0.9 and rnd.random() < (0.55 if wgt < 0.5 else 0.35):
            continue
        s = rnd.uniform(9, 13) * (1 if wgt >= 0.9 else 0.85)
        items.append((rnd.random(), leaf(x, y, s, rnd.uniform(-55, 55), -rnd.uniform(0, 3.4))))
        if wgt >= 0.9 and rnd.random() < 0.4:
            items.append((rnd.random(), leaf(x + rnd.uniform(-7, 7), y + rnd.uniform(-2, 4), s * 0.8, rnd.uniform(-70, 70), -rnd.uniform(0, 3.4))))
    items.sort()
    return frame([], (''.join(defs), g + ''.join(i for _, i in items)))


if __name__ == '__main__':
    open('src/assets/deco/rama_primavera.svg', 'w').write(spring())
    open('src/assets/deco/rama_otono.svg', 'w').write(autumn())
