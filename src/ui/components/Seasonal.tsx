// Animaciones de temporada (prueba de la 0.14). Discretas a propósito:
// - pocas partículas, lentas y semitransparentes, DETRÁS de las tarjetas (se ven difuminadas a
//   través del cristal y en los márgenes; nunca tapan cifras ni textos);
// - en invierno, la nieve que cae sobre la barra de pestañas se va acumulando poco a poco en
//   su borde superior (unos minutos hasta una capa fina; nunca más de unos píxeles);
// - primavera: pétalos que caen; en la barra crece una base uniforme de césped y luego asoman
//   unos tallos con alguna florecilla (0.16.1);
//   verano: destellos cálidos que suben y una ola suave sobre la barra; otoño: hojas que se
//   amontonan en la barra, deprisa (0.16.1);
// - al tocar la barra, lo acumulado salta y cae (la nieve se desprende, las hojas salen volando,
//   la ola salpica, el césped se mece con una ráfaga) y vuelve a acumularse poco a poco (0.16).
// Se apaga sola con «reducir movimiento», se pausa con la app en segundo plano y va a ~30 fps.
// Nada se guarda: lo acumulado empieza de cero al abrir la app.
import { useEffect, useRef } from 'react';
import { seasonOf, type Season } from '../../platform/preferences';
import { usePreferences } from '../i18n';

type P = { x: number; y: number; r: number; vy: number; vx: number; phase: number; rot: number; vr: number; a: number; c: string };

const COUNT: Record<Season, number> = { invierno: 22, primavera: 10, verano: 12, otono: 12 };
const PETALS = ['#f6b3c6', '#f9c9d6', '#f3a6bd'];
const LEAVES = ['#e0a050', '#c96b3c', '#d9b35a', '#b5793a'];
const PILE_MAX = 6; // px de nieve como mucho
const PILE_H = 64; // alto del lienzo sobre la barra (deja sitio a lo que salta al tocarla)
const MAX_LEAVES = 70;
const LAWN_MAX = 4; // px de césped
const MAX_STEMS = 18;
const LEAF_MAX = 4.5; // px de alto del montón de hojas
const GRASS = ['#6fae5a', '#86bf63', '#5c9b4e'];
const LAWN = ['#7cc35a', '#93d06a', '#68b24c'];
const BLOOMS = ['#ffffff', '#ffe27a', '#fff3b0'];

type Rest = { x: number; y: number; rot: number; r: number; c: string; a: number };
type Blade = { x: number; h: number; max: number; lean: number; c: string; bloom: string | null };
type Tuft = { x: number; k: number; lean: number; c: number };
type Bit = { x: number; y: number; vx: number; vy: number; rot: number; vr: number; r: number; c: string; kind: 'dot' | 'petal' | 'leaf'; life: number };

/** Lo acumulado en la barra (se mantiene mientras la app está abierta, aunque cambies de pestaña). */
const store: { season: Season | null; pile: Float32Array | null; petals: Rest[]; leaves: Rest[]; blades: Blade[]; wave: number; lawn: number; tufts: Tuft[] } = {
  season: null,
  pile: null,
  petals: [],
  leaves: [],
  blades: [],
  wave: 0,
  lawn: 0,
  tufts: [],
};

export function Seasonal() {
  const { seasonal, resolvedTheme, decorations } = usePreferences();
  const back = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const season: Season | null = seasonal === 'off' ? null : seasonal === 'auto' ? seasonOf(new Date()) : seasonal;

  // La época activa se marca en <html> para las decoraciones de CSS (gorro, acebo, sandía…).
  // Se ven aunque esté activado «reducir movimiento». Se pueden quitar en Apariencia dejando
  // las animaciones (0.16.2).
  useEffect(() => {
    const root = document.documentElement;
    if (season && decorations) root.dataset.season = season;
    else delete root.dataset.season;
    return () => {
      delete root.dataset.season;
    };
  }, [season, decorations]);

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
      if (season === 'invierno' && (!store.pile || store.pile.length !== cols)) store.pile = new Float32Array(cols);
      if (season === 'primavera' && store.tufts.length !== cols) {
        // Briznas del césped, una cada ~2 px, siempre las mismas para cada ancho.
        let seed = 7;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        store.tufts = Array.from({ length: cols }, (_, i) => ({ x: i * 2 + rnd() * 2, k: 0.6 + rnd() * 0.8, lean: (rnd() - 0.5) * 2.2, c: (rnd() * 3) | 0 }));
      }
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
    if (store.season !== season) Object.assign(store, { season, pile: null, petals: [], leaves: [], blades: [], wave: 0, lawn: 0, tufts: [] });
    resize();
    const bits: Bit[] = []; // lo que salta al tocar la barra
    let gust = 0; // ráfaga al tocar la barra en primavera (de 1 a 0)
    let leafClock = 0;
    /** Tramo recto del borde superior de la barra (las esquinas son redondeadas). */
    const flat = () => ({ a: bar.radius + 6, b: bar.width - bar.radius - 6 });
    /** De 0 a 1: se suaviza hacia los extremos del tramo recto. */
    const taper = (x: number) => {
      const edge = Math.min(x, bar.width - x);
      return Math.min(1, Math.max(0, edge - bar.radius) / 18);
    };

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
      const pile = store.pile;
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

    /** Altura del montón de hojas por columnas de 2 px: cada hoja se apoya en lo que tiene justo
     *  debajo (la primera capa, en el mismo borde de la barra), nunca en el aire. */
    const leafBed = () => {
      const cols = Math.max(1, Math.round(bar.width / 2));
      if (!store.pile || store.pile.length !== cols) store.pile = new Float32Array(cols);
      return store.pile;
    };
    const settleLeaf = (x: number, p: P, fromAbove = true) => {
      // Con el montón lleno ya no se añaden más (antes se quitaban las de abajo y las de encima
      // se quedaban flotando).
      if (store.leaves.length >= MAX_LEAVES) return;
      const bed = leafBed();
      const c = Math.round(x / 2);
      const at = (i: number) => bed[Math.max(0, Math.min(bed.length - 1, i))];
      const y = Math.min(LEAF_MAX * taper(x), (at(c - 1) + at(c) + at(c + 1)) / 3);
      // Aparece en fundido (a: opacidad): las que llegan de fuera empiezan invisibles.
      store.leaves.push({ x, y, rot: (Math.random() - 0.5) * 0.7 + (Math.random() < 0.5 ? 0 : Math.PI), r: p.r, c: p.c, a: fromAbove ? 0.5 : 0 });
      const span = Math.max(1, Math.round(p.r * 0.6));
      for (let k = -span; k <= span; k++) {
        const i = c + k;
        if (i < 0 || i >= bed.length) continue;
        bed[i] = Math.min(LEAF_MAX * taper(i * 2), Math.max(bed[i], y + 0.9 * (1 - Math.abs(k) / (span + 1))));
      }
    };
    /** Primero una base de césped uniforme; cuando ya cubre, asoman tallos con alguna flor. */
    const growGrass = (dt: number) => {
      store.lawn = Math.min(LAWN_MAX, store.lawn + dt * 0.12);
      const { a, b } = flat();
      if (b <= a || store.lawn < LAWN_MAX * 0.7) return;
      if (store.blades.length < MAX_STEMS && Math.random() < dt / 3) {
        const x = a + Math.random() * (b - a);
        const max = (6 + Math.random() * 6) * taper(x);
        store.blades.push({ x, h: 0, max, lean: (Math.random() - 0.5) * 3, c: GRASS[(Math.random() * GRASS.length) | 0], bloom: Math.random() < 0.4 ? BLOOMS[(Math.random() * BLOOMS.length) | 0] : null });
      }
      for (const g of store.blades) g.h = Math.min(g.max, g.h + dt * 0.4);
    };

    /** Al tocar la barra: lo acumulado salta y cae, y vuelve a acumularse poco a poco. */
    const shake = () => {
      const base = PILE_H;
      const up = () => -(70 + Math.random() * 90);
      if (season === 'invierno' && store.pile) {
        const pile = store.pile;
        for (let i = 0; i < pile.length; i += 2) {
          if (pile[i] < 0.6 || bits.length > 90) continue;
          bits.push({ x: i * 2, y: base - pile[i], vx: (Math.random() - 0.5) * 50, vy: up(), rot: 0, vr: 0, r: 0.9 + Math.random() * 1.4, c: dark ? 'rgba(244,248,250,0.95)' : '#fbfdff', kind: 'dot', life: 1 });
        }
        pile.fill(0);
      } else if (season === 'primavera') {
        // El césped está plantado: se mece con una ráfaga y suelta unas briznas.
        gust = 1;
        const { a, b } = flat();
        if (store.lawn > 1) for (let k = 0; k < 14; k++) bits.push({ x: a + Math.random() * (b - a), y: base - store.lawn, vx: (Math.random() - 0.5) * 60, vy: up() * 0.6, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10, r: 1.6, c: LAWN[k % 3], kind: 'petal', life: 1 });
      } else if (season === 'otono') {
        for (const l of store.leaves) bits.push({ x: l.x, y: base - l.y - 1.5, vx: (Math.random() - 0.5) * 90, vy: up(), rot: l.rot, vr: (Math.random() - 0.5) * 10, r: l.r, c: l.c, kind: 'leaf', life: 1 });
        store.leaves = [];
        store.pile?.fill(0);
      } else if (season === 'verano' && store.wave > 0.2) {
        const { a, b } = flat();
        for (let k = 0; k < 26; k++) bits.push({ x: a + Math.random() * (b - a), y: base - 3, vx: (Math.random() - 0.5) * 40, vy: -(50 + Math.random() * 80), rot: 0, vr: 0, r: 0.8 + Math.random() * 1.2, c: 'rgba(120,214,222,0.9)', kind: 'dot', life: 1 });
        store.wave = 0;
      }
    };

    const drawLeafShape = (c: CanvasRenderingContext2D, r: number) => {
      c.beginPath();
      c.moveTo(-r * 1.3, 0);
      c.quadraticCurveTo(0, -r, r * 1.3, 0);
      c.quadraticCurveTo(0, r, -r * 1.3, 0);
    };

    const drawBar = (now: number, step: number) => {
      pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pctx.clearRect(0, 0, bar.width, PILE_H);
      if (!bar.visible) return;
      const base = PILE_H;
      // Recorte de seguridad: nada fuera del tramo recto de la barra.
      pctx.save();
      pctx.beginPath();
      pctx.rect(bar.radius, 0, Math.max(0, bar.width - 2 * bar.radius), PILE_H);
      pctx.clip();
      if (season === 'invierno' && store.pile) {
        const pile = store.pile;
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
      } else if (season === 'primavera') {
        growGrass(step);
        gust = Math.max(0, gust - step * 0.7);
        const t = now / 1000;
        const wind = (x: number) => Math.sin(t * 1.4 + x * 0.05) * 0.6 + gust * 2.6 * Math.sin(t * 9 + x * 0.1);
        const lawn = store.lawn;
        if (lawn > 0.05) {
          // Base uniforme bajo las briznas.
          pctx.beginPath();
          pctx.moveTo(bar.radius, base);
          for (let x = bar.radius; x <= bar.width - bar.radius; x += 3) pctx.lineTo(x, base - lawn * 0.5 * taper(x));
          pctx.lineTo(bar.width - bar.radius, base);
          pctx.closePath();
          pctx.fillStyle = LAWN[2];
          pctx.fill();
          for (let c = 0; c < 3; c++) {
            pctx.beginPath();
            for (const f of store.tufts) {
              if (f.c !== c) continue;
              const h = lawn * f.k * taper(f.x);
              if (h < 0.3) continue;
              pctx.moveTo(f.x - 0.9, base);
              pctx.lineTo(f.x + (f.lean + wind(f.x)) * (h / LAWN_MAX), base - h);
              pctx.lineTo(f.x + 0.9, base);
            }
            pctx.fillStyle = LAWN[c];
            pctx.fill();
          }
        }
        pctx.lineCap = 'round';
        for (const g of store.blades) {
          if (g.h < 0.3) continue;
          const sway = g.lean + wind(g.x) * 1.4;
          const tipX = g.x + sway;
          const tipY = base - g.h;
          pctx.beginPath();
          pctx.moveTo(g.x, base);
          pctx.quadraticCurveTo(g.x + sway * 0.3, base - g.h * 0.6, tipX, tipY);
          pctx.strokeStyle = g.c;
          pctx.lineWidth = 1.1;
          pctx.stroke();
          // Hojitas alternas a lo largo del tallo, apuntando hacia arriba (no en cruz).
          const leaves = g.h > 8 ? 3 : g.h > 4.5 ? 2 : g.h > 2.5 ? 1 : 0;
          for (let k = 0; k < leaves; k++) {
            const f = 0.3 + k * 0.22;
            const lx = g.x + sway * f * f;
            const ly = base - g.h * f;
            const side = (k + (g.x | 0)) % 2 ? 1 : -1;
            pctx.beginPath();
            pctx.moveTo(lx, ly);
            pctx.quadraticCurveTo(lx + side * 2.6, ly - 0.2, lx + side * 3.4, ly - 2.4);
            pctx.quadraticCurveTo(lx + side * 1.2, ly - 1.6, lx, ly);
            pctx.fillStyle = g.c;
            pctx.fill();
          }
          if (g.bloom && g.h > g.max * 0.85) {
            pctx.beginPath();
            // Florecilla: cuatro pétalos diminutos y el centro amarillo.
            for (let k = 0; k < 4; k++) {
              pctx.beginPath();
              pctx.arc(tipX + Math.cos(k * 1.57 + 0.4) * 1.05, tipY - 0.8 + Math.sin(k * 1.57 + 0.4) * 1.05, 0.95, 0, Math.PI * 2);
              pctx.fillStyle = g.bloom;
              pctx.fill();
            }
            pctx.beginPath();
            pctx.arc(tipX, tipY - 0.8, 0.6, 0, Math.PI * 2);
            pctx.fillStyle = '#f2b632';
            pctx.fill();
          }
        }
      } else if (season === 'otono') {
        // Además de las que caen a la vista, se posan hojas «de fuera»: el montón crece deprisa.
        leafClock += step;
        if (leafClock > 0.95) {
          leafClock = 0;
          const { a, b } = flat();
          if (b > a) settleLeaf(a + Math.random() * (b - a), { r: 3 + Math.random() * 2.5, c: LEAVES[(Math.random() * LEAVES.length) | 0] } as P, false);
        }
        for (const l of store.leaves) {
          l.a = Math.min(1, l.a + step / 1.4);
          pctx.save();
          pctx.globalAlpha = l.a;
          pctx.translate(l.x, base - l.y - 1.6);
          pctx.rotate(l.rot);
          pctx.scale(1, 0.62);
          drawLeafShape(pctx, l.r);
          pctx.fillStyle = l.c;
          pctx.shadowColor = 'rgba(80,40,10,0.4)';
          pctx.shadowBlur = 1.5;
          pctx.fill();
          pctx.restore();
        }
      } else if (season === 'verano') {
        // Ola: sube despacio al empezar (y tras salpicar) y se mece sobre el borde de la barra.
        store.wave = Math.min(1, store.wave + step / 4);
        const t = now / 1000;
        const { a, b } = { a: bar.radius, b: bar.width - bar.radius };
        const top = (x: number) => base - store.wave * taper(x) * (3.4 + 1.3 * Math.sin(x * 0.045 + t * 1.5) + 0.8 * Math.sin(x * 0.12 - t * 2.2));
        pctx.beginPath();
        pctx.moveTo(a, base);
        for (let x = a; x <= b; x += 2) pctx.lineTo(x, top(x));
        pctx.lineTo(b, base);
        pctx.closePath();
        const g = pctx.createLinearGradient(0, base - 6, 0, base);
        g.addColorStop(0, dark ? 'rgba(96,206,214,0.85)' : 'rgba(70,192,204,0.8)');
        g.addColorStop(1, dark ? 'rgba(60,160,178,0.6)' : 'rgba(120,214,222,0.55)');
        pctx.fillStyle = g;
        pctx.fill();
        pctx.beginPath();
        for (let x = a; x <= b; x += 2) (x === a ? pctx.moveTo : pctx.lineTo).call(pctx, x, top(x));
        pctx.strokeStyle = 'rgba(255,255,255,0.85)';
        pctx.lineWidth = 1;
        pctx.stroke();
      }
      // Lo que salta al tocar la barra: sube, cae y se desvanece.
      for (let i = bits.length - 1; i >= 0; i--) {
        const q = bits[i];
        q.vy += 320 * step;
        q.x += q.vx * step;
        q.y += q.vy * step;
        q.rot += q.vr * step;
        q.life -= step * 0.9;
        if (q.life <= 0 || q.y > base + 4) {
          bits.splice(i, 1);
          continue;
        }
        pctx.globalAlpha = Math.min(1, q.life * 1.5);
        pctx.fillStyle = q.c;
        if (q.kind === 'dot') {
          pctx.beginPath();
          pctx.arc(q.x, q.y, q.r, 0, Math.PI * 2);
          pctx.fill();
        } else {
          pctx.save();
          pctx.translate(q.x, q.y);
          pctx.rotate(q.rot);
          if (q.kind === 'petal') {
            pctx.beginPath();
            pctx.ellipse(0, 0, q.r, q.r * 0.6, 0, 0, Math.PI * 2);
          } else drawLeafShape(pctx, q.r);
          pctx.fill();
          pctx.restore();
        }
      }
      pctx.globalAlpha = 1;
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
        const lx = p.x - bar.left;
        const landed = season !== 'verano' && bar.visible && p.y >= bar.top - 1 && p.y <= bar.top + 6 && lx > flat().a && lx < flat().b;
        if (landed) {
          if (season === 'invierno') deposit(p.x);
          else if (season === 'otono') settleLeaf(lx, p); // en primavera, los pétalos se pierden en el césped
          Object.assign(p, spawn(false));
          continue;
        }
        if (p.y > H + 12 || p.y < -14 || p.x < -20 || p.x > W + 20) Object.assign(p, spawn(false));
        drawFlake(p);
      }
      ctx.globalAlpha = 1;
      drawBar(now, step);
    };
    raf = requestAnimationFrame(frame);
    const onVis = () => {
      cancelAnimationFrame(raf);
      if (document.visibilityState === 'visible') {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    const onTap = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest?.('.tabbar')) shake();
    };
    addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVis);
    document.addEventListener('pointerdown', onTap, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
      document.removeEventListener('pointerdown', onTap);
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
