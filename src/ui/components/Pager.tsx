// Navegación lateral entre pestañas. Es un contenedor con desplazamiento horizontal nativo:
// la pantalla sigue al dedo, al soltar encaja en la pestaña más cercana (o vuelve a la
// original si el gesto no llega a la mitad) y el navegador separa solo el gesto vertical
// (cada pestaña tiene su propio desplazamiento vertical) del horizontal.
// Al quedarse en otra pestaña principal, las demás vuelven arriba y a su estado inicial (por
// ejemplo, al mes actual): así cada pestaña se abre siempre desde su encabezado. Abrir
// ventanas, formularios o cambiar de mes dentro de una pestaña no lo provoca.
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { SCREENS, type Screen } from '../hooks/useRoute';

type Props = {
  screen: Screen;
  /** Pestaña que se ve en cada momento (cambia mientras se desliza). */
  onVisible: (s: Screen) => void;
  /** Pestaña en la que se ha quedado al terminar el gesto. */
  onSettle: (s: Screen) => void;
  panels: Record<Screen, ReactNode>;
};

export function Pager({ screen, onVisible, onSettle, panels }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Desplazamiento iniciado al pulsar una pestaña: mientras dura, la barra no ilumina las
   *  pestañas intermedias por las que pasa (evita el parpadeo). */
  const programmatic = useRef(false);
  /** Posición a la que va un desplazamiento pedido con la barra de pestañas. */
  const target = useRef(0);
  const index = SCREENS.indexOf(screen);
  const panelRefs = useRef<Partial<Record<Screen, HTMLDivElement | null>>>({});
  const lastSettled = useRef<Screen>(screen);
  const [epochs, setEpochs] = useState<Record<Screen, number>>(() => Object.fromEntries(SCREENS.map((s) => [s, 0])) as Record<Screen, number>);
  /** Las pestañas que no se ven vuelven arriba y a su estado inicial. */
  const resetOthers = (current: Screen) => {
    if (current === lastSettled.current) return;
    lastSettled.current = current;
    for (const s of SCREENS) if (s !== current) panelRefs.current[s]?.scrollTo({ top: 0 });
    setEpochs((e) => Object.fromEntries(SCREENS.map((s) => [s, s === current ? e[s] : e[s] + 1])) as Record<Screen, number>);
  };

  // Al abrir: colocar sin animación en la pestaña de la dirección.
  useLayoutEffect(() => {
    const el = ref.current;
    if (el) el.scrollLeft = index * el.clientWidth;
  }, []);

  // Al pulsar una pestaña (o cambiar la dirección): desplazarse hasta ella.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const left = index * el.clientWidth;
    if (Math.abs(el.scrollLeft - left) > 2) {
      programmatic.current = true;
      target.current = left;
      el.scrollTo({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  }, [index]);

  // Mantener la pestaña al girar el dispositivo o cambiar el tamaño de la ventana.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => (el.scrollLeft = SCREENS.indexOf(screenRef.current) * el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const screenRef = useRef(screen);
  screenRef.current = screen;

  const onScroll = () => {
    const el = ref.current;
    if (!el || !el.clientWidth) return;
    const pos = el.scrollLeft / el.clientWidth;
    if (!programmatic.current) onVisible(SCREENS[Math.min(SCREENS.length - 1, Math.max(0, Math.round(pos)))]);
    clearTimeout(settleTimer.current);
    // Cuando deja de moverse y está encajado en una pestaña, esa es la nueva pestaña.
    settleTimer.current = setTimeout(() => {
      // Un salto pedido con la barra solo termina al llegar a su pestaña: si el navegador va
      // lento, una pausa a mitad de camino no cuenta; si corta la animación, se completa.
      if (programmatic.current && Math.abs(el.scrollLeft - target.current) > 2) {
        settleTimer.current = setTimeout(() => {
          if (programmatic.current && Math.abs(el.scrollLeft - target.current) > 2) el.scrollTo({ left: target.current });
        }, 350);
        return;
      }
      const p = el.scrollLeft / el.clientWidth;
      if (Math.abs(p - Math.round(p)) < 0.02) {
        programmatic.current = false;
        onVisible(SCREENS[Math.round(p)]);
        resetOthers(SCREENS[Math.round(p)]);
        onSettle(SCREENS[Math.round(p)]);
      }
    }, 90);
  };

  return (
    <div className="pager" ref={ref} onScroll={onScroll} onTouchStart={() => (programmatic.current = false)}>
      {SCREENS.map((s) => (
        <div key={s} className="panel" data-screen={s} inert={s !== screen} ref={(el) => void (panelRefs.current[s] = el)}>
          <Fragment key={epochs[s]}>{panels[s]}</Fragment>
        </div>
      ))}
    </div>
  );
}
