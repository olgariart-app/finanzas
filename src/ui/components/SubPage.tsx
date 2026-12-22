// Ventana a pantalla completa que entra desde la derecha (opciones del perfil), con botón
// para volver. Se pinta en <body> para quedar por encima de las pestañas.
//
// En iPhone también se vuelve deslizando desde el borde izquierdo, como en las apps de iOS:
// - el gesto lo recoge una franja invisible pegada al borde izquierdo (EDGE px) que no deja
//   al navegador desplazar ni navegar con ese toque; el resto de la ventana (contenido,
//   formularios, desplazamiento vertical) no cambia;
// - si el gesto es más vertical que horizontal, se deja para el desplazamiento normal;
// - la ventana sigue al dedo y se cierra si pasa de un tercio del ancho o se suelta rápido.
// Con «reducir movimiento» no hay seguimiento animado: basta con deslizar para volver.
import { useEffect, useRef, type ReactNode, type TouchEvent } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../i18n';
import { Icon } from './Icon';

// Ancho de la franja del borde: .edge-swipe en components.css (18 px).

export function SubPage({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; t: number; dx: number; on: boolean | null } | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);

  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const setX = (x: number, animate: boolean) => {
    const el = ref.current;
    if (!el) return;
    el.style.transition = animate ? 'transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1)' : 'none';
    el.style.transform = x ? `translateX(${x}px)` : '';
  };
  const onTouchStart = (e: TouchEvent) => {
    e.stopPropagation();
    const p = e.touches[0];
    if (e.touches.length !== 1) {
      drag.current = null;
      return;
    }
    drag.current = { x: p.clientX, y: p.clientY, t: performance.now(), dx: 0, on: null };
  };
  const onTouchMove = (e: TouchEvent) => {
    e.stopPropagation();
    const d = drag.current;
    if (!d) return;
    const p = e.touches[0];
    const dx = p.clientX - d.x;
    const dy = p.clientY - d.y;
    if (d.on === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      d.on = dx > 0 && dx > Math.abs(dy) * 1.2; // horizontal hacia la derecha: es el gesto
      if (!d.on) {
        drag.current = null;
        return;
      }
    }
    d.dx = Math.max(0, dx);
    if (!reduced()) setX(d.dx, false);
  };
  const onTouchEnd = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.on) return;
    const width = ref.current?.clientWidth ?? innerWidth;
    const fast = d.dx > 50 && d.dx / Math.max(1, performance.now() - d.t) > 0.5;
    if (d.dx > width / 3 || fast) {
      if (reduced()) return onClose();
      setX(width, true);
      setTimeout(onClose, 200);
    } else setX(0, true);
  };

  return createPortal(
    <div ref={ref} className="subpage" role="dialog" aria-modal="true" aria-label={title}>
      <div
        className="edge-swipe"
        aria-hidden="true"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={() => {
          drag.current = null;
          setX(0, true);
        }}
      />
      <header className="subpage-head">
        <button className="icon-btn" onClick={onClose} aria-label={t('common.back')}>
          <Icon name="chevron-left" />
        </button>
        <h2>{title}</h2>
      </header>
      <div className="subpage-body">{children}</div>
    </div>,
    document.body,
  );
}
