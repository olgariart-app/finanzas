"""Genera los iconos de la app a partir de la imagen de referencia aprobada por Olga
(design/logo-referencia.png: hucha blanca 3D con moneda dorada sobre azul turquesa).

- Recorta el icono en cuadrado y rellena las esquinas blancas con el turquesa de alrededor
  (iOS y Android aplican su propio redondeo: el PNG debe ser cuadrado y sin transparencia).
- logo.png: versión con esquinas redondeadas y transparencia para la cabecera de la app.

Uso: pip install opencv-python-headless numpy && python3 tools/make-icons.py
"""
import cv2
import numpy as np

src = cv2.imread('design/logo-referencia.png', cv2.IMREAD_COLOR)
h, w = src.shape[:2]
# Zona del icono: todo lo que no es el blanco del fondo de la imagen.
ink = (src.astype(int).sum(axis=2) < 700)
ys, xs = np.where(ink)
x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
side = min(x1 - x0, y1 - y0)
cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
sq = src[cy - side // 2: cy + side // 2, cx - side // 2: cx + side // 2].copy()

# Esquinas: lo que queda fuera de la forma redondeada (casi blanco y cerca de una esquina).
near_white = (sq.astype(int).sum(axis=2) > 690).astype(np.uint8)
s = sq.shape[0]
yy, xx = np.mgrid[0:s, 0:s]
corner = ((np.minimum(xx, s - 1 - xx) < s * 0.25) & (np.minimum(yy, s - 1 - yy) < s * 0.25)).astype(np.uint8)
holes = cv2.dilate(near_white & corner, np.ones((9, 9), np.uint8))
full = cv2.inpaint(sq, holes * 255, 25, cv2.INPAINT_TELEA)

def save(img, size, path):
    cv2.imwrite(path, cv2.resize(img, (size, size), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_PNG_COMPRESSION, 9])

for name, size in [('icon-192', 192), ('icon-512', 512), ('apple-touch-icon', 180)]:
    save(full, size, f'public/icons/{name}.png')
# Maskable (Android): el dibujo con margen de seguridad sobre el mismo turquesa.
pad = int(s * 0.12)
edge = cv2.copyMakeBorder(full, pad, pad, pad, pad, cv2.BORDER_REPLICATE)
save(edge, 512, 'public/icons/icon-512-maskable.png')

# Logo de la cabecera: esquinas redondeadas con transparencia.
L = 256
small = cv2.resize(full, (L, L), interpolation=cv2.INTER_AREA)
alpha = np.zeros((L * 4, L * 4), np.uint8)
r = int(L * 4 * 0.225)
cv2.rectangle(alpha, (r, 0), (L * 4 - r, L * 4), 255, -1)
cv2.rectangle(alpha, (0, r), (L * 4, L * 4 - r), 255, -1)
for c in [(r, r), (L * 4 - r, r), (r, L * 4 - r), (L * 4 - r, L * 4 - r)]:
    cv2.circle(alpha, c, r, 255, -1, lineType=cv2.LINE_AA)
alpha = cv2.resize(alpha, (L, L), interpolation=cv2.INTER_AREA)
cv2.imwrite('public/icons/logo.png', np.dstack([small, alpha]), [cv2.IMWRITE_PNG_COMPRESSION, 9])
cv2.imwrite('/tmp/icon-check.png', cv2.resize(full, (400, 400), interpolation=cv2.INTER_AREA))
print('ok', side)
