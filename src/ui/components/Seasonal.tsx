// Animaciones de temporada (prueba de la 0.14). Discretas a propósito:
// - pocas partículas, lentas y semitransparentes, DETRÁS de las tarjetas (se ven difuminadas a
//   través del cristal y en los márgenes; nunca tapan cifras ni textos);
// - en invierno, la nieve que cae sobre la barra de pestañas se va acumulando poco a poco en
//   su borde superior (unos minutos hasta una capa fina; nunca más de unos píxeles);
// - primavera: pétalos; verano: destellos cálidos que suben; otoño: hojas.
// Se apaga sola con «reducir movimiento», se pausa con la app en segundo plano y va a ~30 fps.
// Nada se guarda: la nieve acumulada empieza de cero al abrir la app.
import { useEffect, useRef } from 'react';
import { seasonOf, type Season } from '../../platform/preferences';
import { usePreferences } from '../i18n';

type P = { x: number; y: number; r: number; vy: number; vx: number; phase: number; rot: number; vr: number; a: number; c: string };

const COUNT: Record<Season, number> = { invierno: 22, primavera: 10, verano: 12, otono: 9 };
const PETALS = ['#f6b3c6', '#f9c9d6', '#f3a6bd'];
const LEAVES = ['#e0a050', '#c96b3c', '#d9b35a', '#b5793a'];
const PILE_MAX = 6; // px de nieve como mucho
const PILE_H = 12; // alto del lienzo de la nieve acumulada

/** Nieve acumulada (se mantiene mientras la app está abierta, aunque cambies de pestaña). */
let pile: Float32Array | null = null;

export function Seasonal() {
  const { seasonal, resolvedTheme } = usePreferences();
  const back = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const season: Season | null = seasonal === 'off' ? null : seasonal === 'auto' ? seasonOf(new Date()) : seasonal;

  // La época activa se marca en <html> para las decoraciones de CSS (p. ej. gorros en invierno).
  // Son quietas, así que se ven aunque esté activado «reducir movimiento».
  useEffect(() => {
    const root = document.documentElement;
    if (season) root.dataset.season = season;
    else delete root.dataset.season;
    return () => {
      delete root.dataset.season;
    };
  }, [season]);

  useEffect(() => {
    const cb = back.current;
    const cf = front.current;
    if (!season || !cb || !cf) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = cb.getContext('2d');
    const pctx = cf.getContext('2d');
    if (!ctx || !pctx) return;
    const dark = resolvedTheme === 'dark';
    const dpr = Math.min(2, devicePixelRatio || 1);
    let W = 0;
    let H = 0;
    let bar = { left: 0, top: 0, width: 0, visible: false, radius: 0 };

    const measureBar = () => {
      const el = document.querySelector('.tabbar');
      const r = el?.getBoundingClientRect();
      const visible = !!r && r.width > 0 && getComputedStyle(el!).visibility !== 'hidden';
      // Radio de las esquinas: la nieve solo se posa en el tramo recto del borde superior.
      const radius = el ? parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0 : 0;
      bar = r ? { left: r.left, top: r.top, width: r.width, visible, radius } : { left: 0, top: 0, width: 0, visible: false, radius: 0 };
      const cols = Math.max(1, Math.round(bar.width / 2));
      if (!pile || pile.length !== cols) pile = new Float32Array(cols);
      cf.style.left = `${bar.left}px`;
      cf.style.top = `${bar.top - PILE_H + 1}px`;
      cf.style.width = `${bar.width}px`;
      cf.style.height = `${PILE_H}px`;
      cf.width = Math.round(bar.width * dpr);
      cf.height = Math.round(PILE_H * dpr);
    };
    const resize = () => {
      W = innerWidth;
      H = innerHeight;
      cb.width = Math.round(W * dpr);
      cb.height = Math.round(H * dpr);
      measureBar();
    };
    resize();
    if (season !== 'invierno') pile = null;

    const n = Math.round(COUNT[season] * Math.min(2, Math.max(1, W / 420)));
    const spawn = (anywhere: boolean): P => {
      const rising = season === 'verano';
      const r = season === 'invierno' ? 1.3 + Math.random() * 1.9 : season === 'verano' ? 1.2 + Math.random() * 1.6 : 3 + Math.random() * 2.5;
      return {
        x: Math.random() * W,
        y: anywhere ? Math.random() * H : rising ? H + 10 : -10,
        r,
        vy: (season === 'invierno' ? 22 + Math.random() * 22 : season === 'verano' ? -(8 + Math.random() * 10) : 18 + Math.random() * 14) * (rising ? 1 : 1),
        vx: (Math.random() - 0.5) * 8,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 1.2,
        a: season === 'invierno' ? 0.55 + Math.random() * 0.35 : season === 'verano' ? 0.3 + Math.random() * 0.3 : 0.45 + Math.random() * 0.25,
        c: season === 'primavera' ? PETALS[(Math.random() * PETALS.length) | 0] : season === 'otono' ? LEAVES[(Math.random() * LEAVES.length) | 0] : '#ffffff',
      };
    };
    const ps: P[] = Array.from({ length: n }, () => spawn(true));

    const deposit = (x: number) => {
      if (!pile) return;
      const c = Math.round((x - bar.left) / 2);
      for (let k = -6; k <= 6; k++) {
        const i = c + k;
        if (i < 0 || i >= pile.length) continue;
        // Los extremos de la barra son redondeados: la nieve empieza donde acaba la curva y
        // crece poco a poco, sin pasar nunca de los bordes de la barra.
        const edge = Math.min(i, pile.length - 1 - i) * 2;
        const cap = PILE_MAX * Math.min(1, Math.max(0, edge - bar.radius) / 18);
        pile[i] = Math.min(cap, pile[i] + 0.8 * Math.exp(-(k * k) / 12));
      }
      // La nieve se asienta: suaviza la superficie para que no quede dentada.
      for (let pass = 0; pass < 2; pass++)
        for (let i = 1; i < pile.length - 1; i++) pile[i] = pile[i] * 0.5 + (pile[i - 1] + pile[i + 1]) * 0.25;
      for (let i = 0; i < pile.length; i++) {
        const edge = Math.min(i, pile.length - 1 - i) * 2;
        pile[i] = Math.min(pile[i], PILE_MAX * Math.min(1, Math.max(0, edge - bar.radius) / 18));
      }
    };

    const drawFlake = (p: P) => {
      ctx.globalAlpha = p.a;
      if (season === 'invierno') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        if (!dark) {
          // En claro, una sombra azulada suave para que el copo se vea sobre el fondo blanco.
          ctx.shadowColor = 'rgba(70,105,125,0.55)';
          ctx.shadowBlur = 2.5;
        }
        ctx.fill();
        ctx.shadowColor = 'transparent';
      } else if (season === 'verano') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,205,110,0.14)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd36e';
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        if (season === 'primavera') ctx.ellipse(0, 0, p.r, p.r * 0.6, 0, 0, Math.PI * 2);
        else {
          // Hoja: dos arcos con punta.
          ctx.moveTo(-p.r * 1.3, 0);
          ctx.quadraticCurveTo(0, -p.r, p.r * 1.3, 0);
          ctx.quadraticCurveTo(0, p.r, -p.r * 1.3, 0);
        }
        ctx.fillStyle = p.c;
        ctx.fill();
        ctx.restore();
      }
    };

    const drawPile = () => {
      pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pctx.clearRect(0, 0, bar.width, PILE_H);
      if (!pile || !bar.visible) return;
      const base = PILE_H;
      // Recorte de seguridad: nada fuera del tramo recto de la barra.
      pctx.save();
      pctx.beginPath();
      pctx.rect(bar.radius, 0, Math.max(0, bar.width - 2 * bar.radius), PILE_H);
      pctx.clip();
      pctx.beginPath();
      pctx.moveTo(0, base);
      for (let i = 0; i < pile.length; i++) pctx.lineTo(i * 2, base - pile[i]);
      pctx.lineTo(bar.width, base);
      pctx.closePath();
      pctx.fillStyle = dark ? 'rgba(244,248,250,0.94)' : '#fbfdff';
      pctx.shadowColor = dark ? 'rgba(0,0,0,0.4)' : 'rgba(70,105,125,0.6)';
      pctx.shadowBlur = 3;
      pctx.shadowOffsetY = -0.5;
      pctx.fill();
      pctx.shadowColor = 'transparent';
      pctx.restore();
    };

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let barCheck = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      acc += dt;
      if (acc < 1 / 30) return; // ~30 fps es suficiente y gasta la mitad
      const step = acc;
      acc = 0;
      if ((barCheck += step) > 0.5) {
        barCheck = 0;
        measureBar();
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      for (const p of ps) {
        p.phase += step * 1.1;
        p.x += (p.vx + Math.sin(p.phase) * (season === 'invierno' ? 10 : 18)) * step;
        p.y += p.vy * step;
        p.rot += p.vr * step;
        const landed = season === 'invierno' && bar.visible && p.y >= bar.top - 1 && p.y <= bar.top + 6 && p.x > bar.left + bar.radius && p.x < bar.left + bar.width - bar.radius;
        if (landed) {
          deposit(p.x);
          Object.assign(p, spawn(false));
          continue;
        }
        if (p.y > H + 12 || p.y < -14 || p.x < -20 || p.x > W + 20) Object.assign(p, spawn(false));
        drawFlake(p);
      }
      ctx.globalAlpha = 1;
      if (season === 'invierno') drawPile();
    };
    raf = requestAnimationFrame(frame);
    const onVis = () => {
      cancelAnimationFrame(raf);
      if (document.visibilityState === 'visible') {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
      ctx.clearRect(0, 0, cb.width, cb.height);
      pctx.clearRect(0, 0, cf.width, cf.height);
    };
  }, [season, resolvedTheme]);

  if (!season) return null;
  return (
    <>
      <canvas ref={back} className="seasonal-back" aria-hidden="true" />
      <canvas ref={front} className="seasonal-pile" aria-hidden="true" />
    </>
  );
}
