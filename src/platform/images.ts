// Foto de perfil: se elige del dispositivo, se encuadra (mover y ampliar) y se guarda reducida
// (cuadrada, 256 px, JPEG) para que ocupe poco en la base de datos y en las copias. No sale del
// dispositivo.

/** Abre el selector de imágenes. */
export function pickImage(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    input.onchange = () => {
      resolve(input.files?.[0] ?? null);
      input.remove();
    };
    input.addEventListener('cancel', () => {
      resolve(null);
      input.remove();
    });
    document.body.appendChild(input);
    input.click();
  });
}

/** Carga una imagen elegida para encuadrarla. Hay que llamar a `release` al terminar. */
export async function loadImage(file: File): Promise<{ img: HTMLImageElement; release: () => void }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('imagen no válida'));
      i.src = url;
    });
    return { img, release: () => URL.revokeObjectURL(url) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

/**
 * Encuadre de una imagen en un visor cuadrado de lado `view` (px de pantalla).
 * `zoom` ≥ 1 (1 = la imagen cubre justo el visor) y `x`, `y` = esquina de la imagen respecto
 * al visor (≤ 0). Todo se limita para que el visor quede siempre cubierto.
 */
export type Framing = { zoom: number; x: number; y: number };
export const MAX_ZOOM = 4;

export function clampFraming(f: Framing, w: number, h: number, view: number): Framing {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, f.zoom));
  const scale = (view / Math.min(w, h)) * zoom;
  const minX = view - w * scale;
  const minY = view - h * scale;
  return { zoom, x: Math.min(0, Math.max(minX, f.x)), y: Math.min(0, Math.max(minY, f.y)) };
}

/** Encuadre inicial: centrado y sin ampliar. */
export const centeredFraming = (w: number, h: number, view: number): Framing => {
  const scale = view / Math.min(w, h);
  return { zoom: 1, x: (view - w * scale) / 2, y: (view - h * scale) / 2 };
};

/** Cambia la ampliación manteniendo quieto el punto `(px, py)` del visor (p. ej. entre los dedos). */
export function zoomAround(f: Framing, zoom: number, px: number, py: number, w: number, h: number, view: number): Framing {
  const s0 = view / Math.min(w, h);
  const old = s0 * f.zoom;
  const z = Math.min(MAX_ZOOM, Math.max(1, zoom));
  const next = s0 * z;
  const ix = (px - f.x) / old;
  const iy = (py - f.y) / old;
  return clampFraming({ zoom: z, x: px - ix * next, y: py - iy * next }, w, h, view);
}

/** Recorta lo que se ve en el visor y lo reduce a `size` px. Devuelve un data URL JPEG. */
export function cropFramed(img: HTMLImageElement, f: Framing, view: number, size = 256): string {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const scale = (view / Math.min(w, h)) * f.zoom;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('sin canvas');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, -f.x / scale, -f.y / scale, view / scale, view / scale, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', 0.85);
}
