// Lista que se reordena manteniendo pulsado y arrastrando (pensada para el dedo en iPhone).
// - Un toque normal hace lo de siempre (onSelect).
// - Mantener pulsado ~0,45 s «levanta» la fila: se resalta, sigue al dedo y las demás le hacen
//   hueco. Al soltar se llama a onMove con la nueva posición.
// - Si el dedo se mueve antes de tiempo, es desplazamiento normal de la página.
// - Mientras se arrastra se bloquea el desplazamiento (listener táctil no pasivo).
// También funciona con ratón (mantener pulsado el botón).
import { useEffect, useRef, useState, type ReactNode, type PointerEvent } from 'react';

const HOLD_MS = 450;
const SLOP = 8;

type Item = { key: string; label: string; content: ReactNode };

export function SortableList({ items, onSelect, onMove, ariaLabel, hint }: { items: Item[]; onSelect: (key: string) => void; onMove: (key: string, index: number) => void; ariaLabel: (label: string) => string; hint: string }) {
  const list = useRef<HTMLDivElement>(null);
  const press = useRef<{ key: string; index: number; x: number; y: number; timer: ReturnType<typeof setTimeout> | undefined; id: number } | null>(null);
  const [drag, setDrag] = useState<{ key: string; from: number; dy: number; rowH: number } | null>(null);
  const suppressClick = useRef(false);

  // Mientras se arrastra, el dedo no desplaza la página.
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const block = (e: TouchEvent) => {
      if (drag) e.preventDefault();
    };
    el.addEventListener('touchmove', block, { passive: false });
    return () => el.removeEventListener('touchmove', block);
  }, [drag]);

  const target = drag ? Math.max(0, Math.min(items.length - 1, drag.from + Math.round(drag.dy / drag.rowH))) : -1;

  const cancelPress = () => {
    if (press.current?.timer) clearTimeout(press.current.timer);
    press.current = null;
  };
  const onDown = (e: PointerEvent<HTMLButtonElement>, key: string, index: number) => {
    if (e.button !== 0) return;
    const el = e.currentTarget;
    const id = e.pointerId;
    press.current = {
      key,
      index,
      x: e.clientX,
      y: e.clientY,
      id,
      timer: setTimeout(() => {
        const rowH = el.getBoundingClientRect().height;
        try {
          el.setPointerCapture(id);
        } catch {
          /* puntero ya liberado */
        }
        navigator.vibrate?.(8);
        setDrag({ key, from: index, dy: 0, rowH });
      }, HOLD_MS),
    };
  };
  const onMovePtr = (e: PointerEvent) => {
    const p = press.current;
    if (!p) return;
    if (drag) {
      setDrag({ ...drag, dy: e.clientY - p.y });
      return;
    }
    if (Math.abs(e.clientX - p.x) > SLOP || Math.abs(e.clientY - p.y) > SLOP) cancelPress(); // es desplazamiento
  };
  const onUp = () => {
    const p = press.current;
    cancelPress();
    if (!drag || !p) return;
    // El click que sigue al soltar no abre el panel (si el navegador no lo envía, se libera solo).
    suppressClick.current = true;
    setTimeout(() => (suppressClick.current = false), 350);
    const to = target;
    setDrag(null);
    if (to !== drag.from) onMove(drag.key, to);
  };

  return (
    <div ref={list} className={`sortable${drag ? ' is-sorting' : ''}`}>
      {items.map((it, i) => {
        let shift = 0;
        if (drag && it.key !== drag.key) {
          if (drag.from < target && i > drag.from && i <= target) shift = -drag.rowH;
          if (drag.from > target && i < drag.from && i >= target) shift = drag.rowH;
        }
        const dragging = drag?.key === it.key;
        return (
          <button
            key={it.key}
            className={`sub-row sub-row-btn sortable-row${dragging ? ' is-dragging' : ''}`}
            style={dragging ? { transform: `translateY(${drag!.dy}px)` } : shift ? { transform: `translateY(${shift}px)` } : undefined}
            aria-label={ariaLabel(it.label)}
            aria-description={hint}
            onPointerDown={(e) => onDown(e, it.key, i)}
            onPointerMove={onMovePtr}
            onPointerUp={onUp}
            onPointerCancel={() => {
              cancelPress();
              setDrag(null);
            }}
            onContextMenu={(e) => e.preventDefault()}
            onClick={() => {
              if (suppressClick.current) {
                suppressClick.current = false;
                return;
              }
              onSelect(it.key);
            }}
          >
            {it.content}
          </button>
        );
      })}
    </div>
  );
}
