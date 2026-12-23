// Encuadre de la foto de perfil antes de guardarla: arrastrar para mover, pellizcar (o el
// deslizador, o la rueda del ratón) para ampliar o reducir. Se ve el círculo final.
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { MAX_AVATAR_LENGTH } from '../../../core/profile';
import { centeredFraming, clampFraming, cropFramed, MAX_ZOOM, zoomAround, type Framing } from '../../../platform/images';
import { Dialog } from '../../components/Dialog';
import { useI18n } from '../../i18n';

const VIEW = 260; // lado del visor en px

export function PhotoCropper({ img, onCancel, onSave }: { img: HTMLImageElement; onCancel: () => void; onSave: (dataUrl: string) => void }) {
  const { t } = useI18n();
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const [f, setF] = useState<Framing>(() => centeredFraming(w, h, VIEW));
  const [error, setError] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const box = useRef<HTMLDivElement>(null);
  const scale = (VIEW / Math.min(w, h)) * f.zoom;

  // La rueda del ratón amplía alrededor del cursor (necesita un listener no pasivo).
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      setF((cur) => zoomAround(cur, cur.zoom * Math.exp(-e.deltaY / 400), e.clientX - r.left, e.clientY - r.top, w, h, VIEW));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [w, h]);

  const local = (e: PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onDown = (e: PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
  };
  const onMove = (e: PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const now = local(e);
    const others = [...pointers.current.entries()].filter(([id]) => id !== e.pointerId).map(([, p]) => p);
    if (others.length === 0) {
      // Un dedo: mover.
      setF((cur) => clampFraming({ ...cur, x: cur.x + now.x - prev.x, y: cur.y + now.y - prev.y }, w, h, VIEW));
    } else {
      // Dos dedos: ampliar alrededor del punto medio, según cambia la distancia.
      const o = others[0];
      const before = Math.hypot(prev.x - o.x, prev.y - o.y);
      const after = Math.hypot(now.x - o.x, now.y - o.y);
      if (before > 4) setF((cur) => zoomAround(cur, cur.zoom * (after / before), (now.x + o.x) / 2, (now.y + o.y) / 2, w, h, VIEW));
    }
    pointers.current.set(e.pointerId, now);
  };
  const onUp = (e: PointerEvent) => {
    pointers.current.delete(e.pointerId);
  };

  const save = () => {
    try {
      const url = cropFramed(img, f, VIEW);
      if (url.length > MAX_AVATAR_LENGTH) return setError(true);
      onSave(url);
    } catch {
      setError(true);
    }
  };

  return (
    <Dialog title={t('crop.title')} onClose={onCancel}>
      <p className="dialog-sub">{t('crop.hint')}</p>
      <div
        ref={box}
        className="crop-box"
        style={{ width: VIEW, height: VIEW }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        role="img"
        aria-label={t('crop.title')}
      >
        <img src={img.src} alt="" draggable={false} style={{ width: w * scale, height: h * scale, transform: `translate(${f.x}px, ${f.y}px)` }} />
        <div className="crop-mask" aria-hidden="true" />
      </div>
      <label className="crop-zoom">
        <span aria-hidden="true">−</span>
        <input
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={f.zoom}
          aria-label={t('crop.zoom')}
          onChange={(e) => setF((cur) => zoomAround(cur, Number(e.target.value), VIEW / 2, VIEW / 2, w, h, VIEW))}
        />
        <span aria-hidden="true">+</span>
      </label>
      {error && <p className="error">{t('personal.photoError')}</p>}
      <div className="sheet-actions">
        <button className="btn" onClick={() => setF(centeredFraming(w, h, VIEW))}>{t('crop.reset')}</button>
        <button className="btn btn-primary" onClick={save}>{t('common.save')}</button>
      </div>
    </Dialog>
  );
}
