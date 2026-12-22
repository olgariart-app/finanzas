// Informes PDF mensual y anual, generados en el propio dispositivo con jsPDF (sin servidores ni
// servicios externos). Mismo acabado que la app: fondo con halos suaves y tarjetas de cristal
// mate (color translúcido, brillo arriba, reflejo en el borde y sombra en capas), en el tema
// claro u oscuro que tenga la app. Turquesa de acento; verde para ingresos y resultados
// positivos; rojo para gastos y negativos. Todo vectorial (texto, dona, barras y líneas).
//
// Las cifras salen de core/report.ts: solo movimientos registrados (confirmados). Nada se
// inventa: sin datos se muestra un estado vacío y la comparativa solo aparece si el periodo
// anterior tiene movimientos. Ningún bloque se corta entre páginas: cada tarjeta se mide antes
// de dibujarla y las tablas se reparten en tarjetas por página, repitiendo la cabecera.
import { addDays } from '../../core/dates';
import type { CategoryLine, Comparison, EvolutionPoint, GoalLine, MonthReport, YearReport } from '../../core/report';
import type { CategoryId, Cents, Transaction } from '../../core/types';

/** Lo que el informe necesita de la interfaz: textos traducidos, formatos y tema. */
export type ReportText = {
  t: (key: string, params?: Record<string, string | number>) => string;
  euros: (c: Cents, decimals?: boolean) => string;
  percent: (r: number) => string;
  category: (id: CategoryId) => string;
  categoryColor: (id: CategoryId) => string;
  description: (t: Transaction) => string;
  shortDate: (iso: string) => string;
  fullDate: (iso: string) => string;
  monthYear: (y: number, m: number) => string;
  monthShort: (m: number) => string;
  appVersion: string;
  today: string;
  dark: boolean;
};

type RGB = [number, number, number];
type Palette = {
  page: RGB;
  halo1: RGB;
  halo2: RGB;
  card: RGB;
  cardOpacity: number;
  sheen: number; // opacidad máxima del brillo blanco
  rim: number; // opacidad del reflejo del borde
  shadow: number; // opacidad de la sombra
  ink: RGB;
  muted: RGB;
  line: RGB;
  track: RGB; // fondo de barras de progreso
  green: RGB;
  red: RGB;
  accent: RGB;
  accentSoft: RGB;
};

const LIGHT: Palette = {
  page: [244, 247, 247],
  halo1: [0, 196, 180],
  halo2: [60, 140, 255],
  card: [255, 255, 255],
  cardOpacity: 0.8,
  sheen: 0.55,
  rim: 0.95,
  shadow: 0.05,
  ink: [28, 36, 38],
  muted: [104, 116, 120],
  line: [222, 229, 231],
  track: [229, 236, 238],
  green: [22, 138, 85],
  red: [201, 58, 56],
  accent: [11, 150, 140],
  accentSoft: [214, 244, 240],
};
const DARK: Palette = {
  page: [11, 16, 18],
  halo1: [0, 170, 160],
  halo2: [40, 100, 230],
  card: [44, 57, 60],
  cardOpacity: 0.86,
  sheen: 0.1,
  rim: 0.22,
  shadow: 0.22,
  ink: [242, 244, 242],
  muted: [160, 174, 175],
  line: [66, 82, 86],
  track: [62, 78, 82],
  green: [91, 214, 154],
  red: [255, 124, 120],
  accent: [101, 211, 199],
  accentSoft: [31, 68, 66],
};

const W = 210;
const H = 297;
const M = 14; // margen
const CW = W - 2 * M; // ancho útil
const TOP = 26; // contenido debajo de la cabecera de página
const BOTTOM = H - 16; // contenido encima del pie
const R = 4.5; // radio de las tarjetas
const PAD = 6; // relleno de las tarjetas

const hexToRgb = (hex: string): RGB => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [150, 160, 165];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Las fuentes estándar del PDF no tienen algunos signos tipográficos: se sustituyen. */
const clean = (s: string) => s.replace(/\u2212/g, '-').replace(/[\u202f\u00a0]/g, ' ').replace(/[\u2026]/g, '...').replace(/[\u2018\u2019]/g, "'");

type Doc = import('jspdf').jsPDF;
type TextOpts = { size?: number; bold?: boolean; color?: RGB; align?: 'left' | 'right' | 'center'; maxWidth?: number; spacing?: number };

class Writer {
  y = TOP;
  readonly p: Palette;
  constructor(
    readonly doc: Doc,
    readonly x: ReportText,
    readonly kicker: string,
    readonly title: string,
  ) {
    this.p = x.dark ? DARK : LIGHT;
  }

  // ---------- Primitivas ----------
  fill(c: RGB) {
    this.doc.setFillColor(c[0], c[1], c[2]);
  }
  stroke(c: RGB) {
    this.doc.setDrawColor(c[0], c[1], c[2]);
  }
  alpha(a: number) {
    const D = this.doc as Doc & { GState: new (o: Record<string, number>) => unknown; setGState: (g: unknown) => void };
    D.setGState(new D.GState({ opacity: a, 'stroke-opacity': a }));
  }
  font(size: number, bold = false) {
    this.doc.setFont('helvetica', bold ? 'bold' : 'normal');
    this.doc.setFontSize(size);
  }
  width(s: string, size: number, bold = false) {
    this.font(size, bold);
    return this.doc.getTextWidth(clean(s));
  }
  text(s: string, x: number, y: number, o: TextOpts = {}) {
    this.font(o.size ?? 9.5, o.bold);
    const c = o.color ?? this.p.ink;
    this.doc.setTextColor(c[0], c[1], c[2]);
    let str = clean(s);
    if (o.maxWidth) while (str.length > 2 && this.doc.getTextWidth(str) > o.maxWidth) str = str.slice(0, -2).trimEnd() + '.';
    this.doc.text(str, x, y, { align: o.align ?? 'left', charSpace: o.spacing ?? 0 });
  }

  // ---------- Página ----------
  /** Fondo de la página: color base y halos suaves (degradado radial con círculos). */
  background() {
    const { doc, p } = this;
    this.fill(p.page);
    doc.rect(0, 0, W, H, 'F');
    const halo = (cx: number, cy: number, r: number, c: RGB, max: number) => {
      const steps = 14;
      this.fill(c);
      for (let i = 0; i < steps; i++) {
        this.alpha(max / steps);
        doc.circle(cx, cy, r * (1 - i / steps), 'F');
      }
      this.alpha(1);
    };
    const k = this.x.dark ? 0.32 : 0.26;
    halo(-8, -6, 95, p.halo1, k);
    halo(W + 12, 120, 90, p.halo2, k * 0.8);
    halo(-10, H + 10, 100, p.halo2, k * 0.7);
    halo(W + 6, H - 10, 80, p.halo1, k * 0.8);
  }
  /** Cabecera pequeña de cada página: marca y título del informe. */
  pageHeader() {
    const { doc, p } = this;
    this.fill(p.accent);
    doc.roundedRect(M, 9, 6.5, 6.5, 1.8, 1.8, 'F');
    this.text('F', M + 3.25, 13.7, { size: 9, bold: true, color: this.x.dark ? [12, 36, 34] : [255, 255, 255], align: 'center' });
    this.text('Finanzas', M + 9, 13.8, { size: 10, bold: true });
    this.text(`${this.kicker} · ${this.title}`, W - M, 13.8, { size: 8, color: p.muted, align: 'right', maxWidth: 110 });
  }
  newPage() {
    this.doc.addPage();
    this.background();
    this.pageHeader();
    this.y = TOP;
  }
  /** Asegura que caben `h` mm; si no, pasa de página. */
  ensure(h: number) {
    if (this.y + h > BOTTOM) this.newPage();
  }
  /** Pie: versión, nota y «página x de y» en todas las páginas (al final, cuando se sabe el total). */
  footers() {
    const n = this.doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      this.doc.setPage(i);
      this.stroke(this.p.line);
      this.doc.setLineWidth(0.2);
      this.doc.line(M, H - 11, W - M, H - 11);
      this.text(this.x.t('report.footer', { version: this.x.appVersion }), M, H - 6.5, { size: 7, color: this.p.muted, maxWidth: 140 });
      this.text(this.x.t('report.pageOf', { n: i, total: n }), W - M, H - 6.5, { size: 7, color: this.p.muted, align: 'right' });
    }
  }

  // ---------- Tarjeta de cristal ----------
  card(x: number, y: number, w: number, h: number, opts: { tint?: RGB; strong?: boolean } = {}) {
    const { doc, p } = this;
    // Sombra suave en capas.
    this.fill([0, 0, 0]);
    for (let i = 4; i >= 1; i--) {
      this.alpha(p.shadow * (i === 1 ? 1 : 0.6) / i);
      doc.roundedRect(x - i * 0.35, y + i * 0.55, w + i * 0.7, h + i * 0.45, R + i * 0.4, R + i * 0.4, 'F');
    }
    // Cristal: color translúcido.
    this.fill(opts.tint ?? p.card);
    this.alpha(opts.strong ? Math.min(1, p.cardOpacity + 0.08) : p.cardOpacity);
    doc.roundedRect(x, y, w, h, R, R, 'F');
    // Brillo: luz blanca arriba que se apaga (bandas muy finas, recortadas a la tarjeta).
    doc.saveGraphicsState();
    doc.roundedRect(x, y, w, h, R, R, null as unknown as string);
    doc.clip();
    doc.discardPath();
    this.fill([255, 255, 255]);
    const bands = 12;
    const bandH = (h * 0.5) / bands;
    for (let i = 0; i < bands; i++) {
      this.alpha((p.sheen * (1 - i / bands)) / 3.2);
      doc.rect(x, y + i * bandH, w, bandH + 0.05, 'F');
    }
    doc.restoreGraphicsState();
    // Reflejo del borde: canto de luz arriba y borde fino alrededor.
    this.alpha(p.rim * 0.45);
    this.stroke([255, 255, 255]);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, y, w, h, R, R, 'S');
    this.alpha(p.rim);
    doc.setLineWidth(0.35);
    doc.line(x + R, y + 0.18, x + w - R, y + 0.18);
    this.alpha(1);
  }
  /** Bloque dentro de una tarjeta: mide, pasa de página si hace falta, dibuja y avanza. */
  block(h: number, draw: (top: number) => void, gap = 5) {
    this.ensure(h);
    this.card(M, this.y, CW, h);
    draw(this.y);
    this.y += h + gap;
  }
  sectionTitle(title: string, need: number) {
    this.ensure(10 + need); // el título nunca se queda solo al final de una página
    this.text(title, M + 1, this.y + 5, { size: 12.5, bold: true });
    this.fill(this.p.accent);
    this.doc.roundedRect(M + 1, this.y + 7.4, 9, 0.9, 0.45, 0.45, 'F');
    this.y += 12;
  }
  /** Etiqueta pequeña de color (chip). */
  chip(label: string, x: number, y: number, color: RGB, align: 'left' | 'right' = 'left') {
    const w = this.width(label, 7.5, true) + 5;
    const left = align === 'right' ? x - w : x;
    this.fill(color);
    this.alpha(this.x.dark ? 0.22 : 0.13);
    this.doc.roundedRect(left, y - 3.6, w, 5.2, 2.6, 2.6, 'F');
    this.alpha(1);
    this.text(label, left + 2.5, y, { size: 7.5, bold: true, color });
  }

  // ---------- Contenido ----------
  hero(kicker: string, title: string, subtitle: string) {
    this.text(kicker.toLocaleUpperCase(), M + 1, this.y + 4, { size: 8, bold: true, color: this.p.accent, spacing: 0.6 });
    this.text(title, M + 1, this.y + 15, { size: 24, bold: true });
    this.text(subtitle, M + 1, this.y + 22, { size: 9, color: this.p.muted });
    this.y += 30;
  }

  /** Resumen: balance del periodo grande y cuatro cifras (ingresos, gastos, ahorro, saldo). */
  summary(f: { income: Cents; spent: Cents; saved: Cents; net: Cents; balance: Cents; rate: number | null }, balanceLabel: string) {
    const { p, x } = this;
    const signColor = (v: number): RGB => (v > 0 ? p.green : v < 0 ? p.red : p.ink);
    this.block(30, (top) => {
      this.text(x.t('report.netPeriod'), M + PAD, top + 9, { size: 8.5, color: p.muted });
      this.text(signed(x, f.net), M + PAD, top + 22, { size: 24, bold: true, color: signColor(f.net) });
      if (f.rate !== null) this.chip(x.t('report.rateChip', { pct: x.percent(f.rate) }), W - M - PAD, top + 10, p.accent, 'right');
      this.text(x.t('report.netFormula'), W - M - PAD, top + 22, { size: 7.5, color: p.muted, align: 'right', maxWidth: 80 });
    }, 4);
    const items: { label: string; value: string; color: RGB; dot: RGB }[] = [
      { label: x.t('report.income'), value: x.euros(f.income, true), color: p.green, dot: p.green },
      { label: x.t('report.spent'), value: x.euros(f.spent, true), color: p.red, dot: p.red },
      { label: x.t('report.saved'), value: x.euros(f.saved, true), color: p.accent, dot: p.accent },
      { label: balanceLabel, value: x.euros(f.balance, true), color: signColor(f.balance), dot: p.muted },
    ];
    const gap = 3.5;
    const w = (CW - gap * 3) / 4;
    const h = 22;
    this.ensure(h);
    items.forEach((it, i) => {
      const cx = M + i * (w + gap);
      this.card(cx, this.y, w, h);
      this.fill(it.dot);
      this.doc.circle(cx + 5.2, this.y + 7.2, 1.1, 'F');
      this.text(it.label, cx + 7.8, this.y + 8.2, { size: 7.5, color: p.muted, maxWidth: w - 10 });
      this.text(it.value, cx + 4.2, this.y + 16.5, { size: 11.5, bold: true, color: it.color, maxWidth: w - 7 });
    });
    this.y += h + 5;
  }

  /** Indicadores: tasa de ahorro, mayor gasto y comparativa con el periodo anterior. */
  indicators(r: { income: Cents; spent: Cents; saved: Cents; net: Cents; rate: number | null; top: CategoryLine | null; comparison: Comparison }, prevLabel: string) {
    const { p, x } = this;
    const c = r.comparison;
    const rows: [string, Cents, Cents, boolean][] = c
      ? [
          [x.t('report.income'), r.income, c.previous.income, true],
          [x.t('report.spent'), r.spent, c.previous.spent, false],
          [x.t('report.saved'), r.saved, c.previous.saved, true],
          [x.t('report.netShort'), r.net, c.previous.net, true],
        ]
      : [];
    const h = c ? 50 : 40;
    this.block(h, (top) => {
      const col = (CW - 2 * PAD) / 2;
      // Tasa de ahorro
      this.text(x.t('report.rateTitle'), M + PAD, top + 9, { size: 8, color: p.muted });
      this.text(r.rate !== null ? x.percent(r.rate) : '-', M + PAD, top + 19, { size: 16, bold: true, color: r.rate === null ? p.muted : r.rate >= 0 ? p.accent : p.red });
      this.text(r.rate !== null ? x.t('report.rateHint') : x.t('report.noIncome'), M + PAD, top + 25, { size: 7.5, color: p.muted, maxWidth: col - 6 });
      // Mayor gasto
      const x2 = M + PAD + col;
      this.text(x.t('report.topCategory'), x2, top + 9, { size: 8, color: p.muted });
      if (r.top) {
        this.fill(hexToRgb(x.categoryColor(r.top.id)));
        this.doc.circle(x2 + 1.6, top + 16.6, 1.6, 'F');
        this.text(x.category(r.top.id), x2 + 5, top + 18, { size: 12, bold: true, maxWidth: col - 8 });
        this.text(`${x.euros(r.top.amount, true)} · ${x.percent(r.top.share)}`, x2, top + 25, { size: 7.5, color: p.muted });
      } else this.text('-', x2, top + 19, { size: 16, bold: true, color: p.muted });
      // Comparativa
      this.stroke(p.line);
      this.doc.setLineWidth(0.2);
      this.doc.line(M + PAD, top + 29.5, W - M - PAD, top + 29.5);
      if (!c) {
        this.text(x.t("report.noComparison"), M + PAD, top + 35.5, { size: 7.5, color: p.muted, maxWidth: CW - 2 * PAD });
        return;
      }
      this.text(x.t('report.vsPrevious', { period: prevLabel }), M + PAD, top + 35.5, { size: 8, bold: true });
      const cw = (CW - 2 * PAD) / 4;
      rows.forEach(([label, now, before, upIsGood], i) => {
        const cx = M + PAD + i * cw;
        const diff = now - before;
        const good = diff === 0 ? null : (diff > 0) === upIsGood;
        const color = good === null ? p.muted : good ? p.green : p.red;
        const pct = before !== 0 ? ` (${diff >= 0 ? '+' : '-'}${x.percent(Math.abs(diff / before))})` : '';
        this.text(label, cx, top + 41.5, { size: 7.5, color: p.muted, maxWidth: cw - 2 });
        this.text(`${signed(x, diff)}${pct}`, cx, top + 46.5, { size: 8.5, bold: true, color, maxWidth: cw - 2 });
      });
    });
  }

  /** Dona de gastos por categoría con leyenda (importe y %). Una sola categoría: anillo completo. */
  donut(lines: CategoryLine[]) {
    const { doc, p, x } = this;
    const rowH = 6.4;
    const h = Math.max(62, 12 + lines.length * rowH + 6);
    this.block(h, (top) => {
      const cx = M + PAD + 26;
      const cy = top + h / 2;
      const ro = 24;
      const ri = 15.5;
      const total = lines.reduce((s, l) => s + l.amount, 0);
      const gap = lines.length > 1 ? 0.012 : 0; // pequeña separación entre porciones (radianes)
      let a0 = -Math.PI / 2;
      for (const l of lines) {
        const sweep = (l.amount / total) * Math.PI * 2;
        const from = a0 + gap / 2;
        const to = a0 + sweep - gap / 2;
        a0 += sweep;
        if (to <= from) continue;
        const steps = Math.max(4, Math.ceil(((to - from) * 180) / Math.PI / 2));
        const pts: [number, number][] = [];
        for (let i = 0; i <= steps; i++) {
          const a = from + ((to - from) * i) / steps;
          pts.push([cx + ro * Math.cos(a), cy + ro * Math.sin(a)]);
        }
        for (let i = steps; i >= 0; i--) {
          const a = from + ((to - from) * i) / steps;
          pts.push([cx + ri * Math.cos(a), cy + ri * Math.sin(a)]);
        }
        this.fill(hexToRgb(x.categoryColor(l.id)));
        polygon(doc, pts);
      }
      // Total en el centro.
      this.text(x.t('report.total'), cx, cy - 1.5, { size: 7, color: p.muted, align: 'center' });
      this.text(x.euros(total), cx, cy + 4, { size: 10, bold: true, align: 'center', maxWidth: ri * 2 - 3 });
      // Leyenda.
      const lx = M + PAD + 60;
      const lw = W - M - PAD - lx;
      let ly = top + (h - lines.length * rowH) / 2 + 4;
      for (const l of lines) {
        this.fill(hexToRgb(x.categoryColor(l.id)));
        doc.roundedRect(lx, ly - 2.9, 3.2, 3.2, 0.9, 0.9, 'F');
        this.text(x.category(l.id), lx + 5.5, ly, { size: 9, maxWidth: lw - 48 });
        this.text(x.euros(l.amount, true), W - M - PAD - 16, ly, { size: 9, bold: true, align: 'right' });
        this.text(x.percent(l.share), W - M - PAD, ly, { size: 8.5, color: p.muted, align: 'right' });
        ly += rowH;
      }
    });
  }

  /** Barras por mes: ingresos (verde), gastos (rojo) y ahorro (turquesa). */
  evolutionBars(points: EvolutionPoint[], label: (pt: EvolutionPoint) => string) {
    const { doc, p, x } = this;
    const h = 72;
    this.block(h, (top) => {
      this.text(x.t('report.evoBarsTitle'), M + PAD, top + 8, { size: 9, bold: true });
      legend(this, [
        [p.green, x.t('report.income')],
        [p.red, x.t('report.spent')],
        [p.accent, x.t('report.saved')],
      ], W - M - PAD, top + 8);
      const chartTop = top + 15;
      const chartH = h - 30;
      const left = M + PAD + 16;
      const right = W - M - PAD;
      const max = Math.max(1, ...points.map((q) => Math.max(q.income, q.spent, q.saved)));
      const { max: nice, steps } = niceAxis(max);
      // Ejes y líneas guía.
      doc.setLineWidth(0.15);
      for (let i = 0; i <= steps; i++) {
        const yy = chartTop + chartH - (chartH * i) / steps;
        this.stroke(p.line);
        doc.line(left, yy, right, yy);
        this.text(x.euros((nice * i) / steps), left - 2, yy + 1, { size: 6.5, color: p.muted, align: 'right' });
      }
      const slot = (right - left) / points.length;
      const bw = Math.min(6, slot * 0.22);
      points.forEach((q, i) => {
        const x0 = left + i * slot + slot / 2 - bw * 1.5 - 0.6;
        ([[q.income, p.green], [q.spent, p.red], [q.saved, p.accent]] as [number, RGB][]).forEach(([v, c], j) => {
          const bh = (chartH * v) / nice;
          if (bh <= 0) return;
          this.fill(c);
          doc.roundedRect(x0 + j * (bw + 0.6), chartTop + chartH - bh, bw, bh, Math.min(0.9, bh / 2), Math.min(0.9, bh / 2), 'F');
        });
        this.text(label(q), left + i * slot + slot / 2, chartTop + chartH + 5, { size: 7, color: q.hasData ? p.muted : p.line, align: 'center' });
      });
    });
  }

  /** Línea del saldo al cerrar cada mes, con área suave debajo. */
  balanceLine(points: EvolutionPoint[], label: (pt: EvolutionPoint) => string) {
    const { doc, p, x } = this;
    const h = 62;
    this.block(h, (top) => {
      this.text(x.t('report.evoBalanceTitle'), M + PAD, top + 8, { size: 9, bold: true });
      this.text(x.t('report.evoBalanceHint'), W - M - PAD, top + 8, { size: 7, color: p.muted, align: 'right', maxWidth: 90 });
      const chartTop = top + 15;
      const chartH = h - 28;
      const left = M + PAD + 16;
      const right = W - M - PAD;
      const vals = points.map((q) => q.balance);
      const min = Math.min(0, ...vals);
      const max = Math.max(0, ...vals);
      const span = max - min || 1;
      const slot = (right - left) / points.length;
      const xOf = (i: number) => left + i * slot + slot / 2;
      const yOf = (v: number) => chartTop + chartH - ((v - min) / span) * chartH;
      doc.setLineWidth(0.15);
      this.stroke(p.line);
      doc.line(left, yOf(0), right, yOf(0));
      this.text(x.euros(max), left - 2, chartTop + 1, { size: 6.5, color: p.muted, align: 'right' });
      if (min < 0) this.text(x.euros(min), left - 2, chartTop + chartH + 1, { size: 6.5, color: p.muted, align: 'right' });
      this.text(x.euros(0), left - 2, yOf(0) + 1, { size: 6.5, color: p.muted, align: 'right' });
      // Área
      const pts = points.map((q, i) => [xOf(i), yOf(q.balance)] as [number, number]);
      this.fill(p.accent);
      this.alpha(this.x.dark ? 0.18 : 0.12);
      polygon(doc, [[pts[0][0], yOf(0)], ...pts, [pts[pts.length - 1][0], yOf(0)]]);
      this.alpha(1);
      this.stroke(p.accent);
      doc.setLineWidth(0.8);
      for (let k = 1; k < pts.length; k++) doc.line(pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1]);
      points.forEach((q, i) => {
        this.fill(q.balance >= 0 ? p.accent : p.red);
        doc.circle(pts[i][0], pts[i][1], 1, 'F');
        this.text(label(q), xOf(i), chartTop + chartH + 5, { size: 7, color: p.muted, align: 'center' });
      });
      // Último valor.
      const last = points[points.length - 1];
      this.text(x.euros(last.balance), pts[pts.length - 1][0], pts[pts.length - 1][1] - 2.5, { size: 7.5, bold: true, color: last.balance >= 0 ? p.accent : p.red, align: 'right' });
    });
  }

  /** Objetivos: acumulado, pendiente y barra de progreso. */
  goals(lines: GoalLine[], contributedLabel: string) {
    const { doc, p, x } = this;
    const rowH = 19;
    // Una tarjeta por página si hay muchos: se reparten sin cortar ninguno.
    let i = 0;
    while (i < lines.length) {
      const room = Math.max(1, Math.floor((BOTTOM - this.y - 8) / rowH));
      if (room < 1 || this.y + rowH + 8 > BOTTOM) {
        this.newPage();
        continue;
      }
      const chunk = lines.slice(i, i + room);
      const h = chunk.length * rowH + 6;
      this.block(h, (top) => {
        chunk.forEach((g, k) => {
          const y0 = top + 4 + k * rowH;
          if (k > 0) {
            this.stroke(p.line);
            doc.setLineWidth(0.15);
            doc.line(M + PAD, y0 - 0.5, W - M - PAD, y0 - 0.5);
          }
          const pending = Math.max(0, g.goal.target - g.saved);
          this.text(g.goal.name, M + PAD, y0 + 5.5, { size: 10, bold: true, maxWidth: 85 });
          if (g.goal.finishedAt) this.chip(x.t('report.finished'), M + PAD + Math.min(85, this.width(g.goal.name, 10, true)) + 3, y0 + 5.3, p.green);
          this.text(x.percent(g.progress), W - M - PAD, y0 + 5.5, { size: 10, bold: true, color: p.accent, align: 'right' });
          this.fill(p.track);
          doc.roundedRect(M + PAD, y0 + 8, CW - 2 * PAD, 2.6, 1.3, 1.3, 'F');
          if (g.progress > 0) {
            this.fill(p.accent);
            doc.roundedRect(M + PAD, y0 + 8, Math.max(2.6, (CW - 2 * PAD) * g.progress), 2.6, 1.3, 1.3, 'F');
          }
          const c = g.contributed;
          this.text(x.t('report.goalLine', { saved: x.euros(g.saved, true), target: x.euros(g.goal.target, true), pending: x.euros(pending, true) }), M + PAD, y0 + 15.5, { size: 7.5, color: p.muted, maxWidth: 120 });
          this.text(`${contributedLabel}: ${signed(x, c)}`, W - M - PAD, y0 + 15.5, { size: 7.5, color: c > 0 ? p.green : c < 0 ? p.red : p.muted, align: 'right' });
        });
      });
      i += chunk.length;
    }
  }

  /** Tabla de movimientos: fecha, concepto, categoría, tipo e importe. Se reparte en tarjetas
   *  por página; ninguna fila se corta y la cabecera se repite. */
  movements(list: Transaction[]) {
    const { doc, p, x } = this;
    const rowH = 7;
    const headH = 10;
    const cols = [
      { title: x.t('report.date'), w: 20 },
      { title: x.t('report.concept'), w: 58 },
      { title: x.t('report.category'), w: 42 },
      { title: x.t('report.type'), w: 22 },
      { title: x.t('report.amount'), w: CW - 2 * PAD - 142, align: 'right' as const },
    ];
    let i = 0;
    while (i < list.length) {
      const room = Math.floor((BOTTOM - this.y - headH - 4) / rowH);
      if (room < 3) {
        this.newPage();
        continue;
      }
      const chunk = list.slice(i, i + room);
      const h = headH + chunk.length * rowH + 3;
      this.block(h, (top) => {
        let cx = M + PAD;
        for (const c of cols) {
          this.text(c.title.toLocaleUpperCase(), c.align === 'right' ? cx + c.w : cx, top + 7, { size: 6.8, bold: true, color: p.muted, align: c.align ?? 'left', spacing: 0.3 });
          cx += c.w;
        }
        chunk.forEach((t, k) => {
          const y0 = top + headH + k * rowH;
          this.stroke(p.line);
          doc.setLineWidth(0.15);
          doc.line(M + PAD, y0, W - M - PAD, y0);
          const income = t.type === 'ingreso';
          const color = income ? p.green : p.red;
          const cells = [x.shortDate(t.date), x.description(t), x.category(t.categoryId), x.t(income ? 'report.typeIncome' : 'report.typeExpense'), `${income ? '+' : '-'}${x.euros(t.amount, true)}`];
          let cx2 = M + PAD;
          cols.forEach((c, j) => {
            if (j === 3) this.chip(cells[j], cx2, y0 + 4.8, color);
            else this.text(cells[j], c.align === 'right' ? cx2 + c.w : cx2, y0 + 4.8, { size: 8.3, bold: j === 4, color: j === 4 ? color : j === 0 || j === 2 ? p.muted : p.ink, align: c.align ?? 'left', maxWidth: c.w - 2.5 });
            cx2 += c.w;
          });
        });
      });
      i += chunk.length;
    }
  }

  /** Estado vacío: sin movimientos en el periodo. */
  emptyState(title: string, sub: string) {
    const { doc, p } = this;
    this.block(58, (top) => {
      const cx = W / 2;
      this.fill(p.accentSoft);
      doc.circle(cx, top + 18, 8, 'F');
      this.stroke(p.accent);
      doc.setLineWidth(0.7);
      // Icono: documento con una línea (sin datos).
      doc.roundedRect(cx - 3, top + 13.5, 6, 8.5, 1, 1, 'S');
      doc.line(cx - 1.5, top + 17, cx + 1.5, top + 17);
      doc.line(cx - 1.5, top + 19, cx + 0.5, top + 19);
      this.text(title, cx, top + 35, { size: 12, bold: true, align: 'center' });
      this.text(sub, cx, top + 42, { size: 8.5, color: p.muted, align: 'center', maxWidth: CW - 30 });
    });
  }

  note(s: string) {
    this.ensure(8);
    this.text(s, M + 1, this.y + 2, { size: 7, color: this.p.muted, maxWidth: CW - 2 });
    this.y += 6;
  }
}

/** Polígono relleno (porciones de la dona, áreas). */
function polygon(doc: Doc, pts: [number, number][]) {
  const rel: [number, number][] = [];
  for (let i = 1; i < pts.length; i++) rel.push([pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]);
  doc.lines(rel, pts[0][0], pts[0][1], [1, 1], 'F', true);
}

/** Leyenda alineada a la derecha. */
function legend(w: Writer, items: [RGB, string][], right: number, y: number) {
  let x = right;
  for (let i = items.length - 1; i >= 0; i--) {
    const [c, label] = items[i];
    const tw = w.width(label, 7.5);
    w.text(label, x, y, { size: 7.5, color: w.p.muted, align: 'right' });
    x -= tw + 2;
    w.fill(c);
    w.doc.roundedRect(x - 2.8, y - 2.6, 2.8, 2.8, 0.7, 0.7, 'F');
    x -= 2.8 + 5;
  }
}

/** Máximo «redondo» del eje y en cuántas divisiones se parte para que cada una sea redonda. */
function niceAxis(v: number): { max: number; steps: number } {
  const e = Math.pow(10, Math.floor(Math.log10(v)));
  for (const [m, steps] of [[1, 4], [2, 4], [2.5, 5], [3, 3], [4, 4], [5, 5], [6, 3], [8, 4], [10, 5]] as const) if (v <= m * e) return { max: m * e, steps };
  return { max: 10 * e, steps: 5 };
}

const signed = (x: ReportText, v: Cents) => `${v < 0 ? '-' : v > 0 ? '+' : ''}${x.euros(Math.abs(v), true)}`;

async function newDoc(): Promise<Doc> {
  const { jsPDF } = await import('jspdf');
  return new jsPDF({ unit: 'mm', format: 'a4', compress: true });
}

const YEAR_MOVEMENTS = 40;

export async function monthPdf(r: MonthReport, x: ReportText): Promise<Blob> {
  const doc = await newDoc();
  const period = x.monthYear(r.year, r.month);
  const w = new Writer(doc, x, x.t('report.kickerMonth'), period);
  doc.setProperties({ title: `Finanzas · ${clean(period)}`, creator: 'Finanzas' });
  w.background();
  w.pageHeader();
  w.hero(x.t('report.kickerMonth'), period, x.t('report.periodLine', { from: x.fullDate(r.from), to: x.fullDate(addDays(r.to, -1)), date: x.today }));
  const shortLabel = (q: EvolutionPoint) => x.monthShort(q.month);
  if (!r.count) {
    w.emptyState(x.t('report.emptyTitle'), x.t('report.emptySub'));
    if (r.goals.length) {
      w.sectionTitle(x.t('report.goals'), 25);
      w.goals(r.goals, x.t('report.contributedMonth'));
    }
  } else {
    w.sectionTitle(x.t('report.summary'), 60);
    w.summary({ income: r.income, spent: r.spent, saved: r.saved, net: r.net, balance: r.balance, rate: r.income ? r.savingsRate : null }, x.t('report.balanceEnd'));
    w.sectionTitle(x.t('report.indicators'), 50);
    w.indicators({ income: r.income, spent: r.spent, saved: r.saved, net: r.net, rate: r.income ? r.savingsRate : null, top: r.byCategory[0] ?? null, comparison: r.comparison }, r.comparison ? x.monthYear(r.comparison.label.year, r.comparison.label.month ?? 0) : '');
    w.sectionTitle(x.t('report.distribution'), 62);
    if (r.byCategory.length) w.donut(r.byCategory);
    else w.emptyState(x.t('report.noExpenses'), x.t('report.noExpensesSub'));
    w.sectionTitle(x.t('report.evolution'), 72);
    w.evolutionBars(r.evolution, shortLabel);
    w.balanceLine(r.evolution, shortLabel);
    if (r.goals.length) {
      w.sectionTitle(x.t('report.goals'), 25);
      w.goals(r.goals, x.t('report.contributedMonth'));
    }
    w.sectionTitle(x.t('report.movementsTitle', { n: r.count }), 35);
    w.movements(r.movements);
  }
  w.note(x.t('report.note'));
  w.footers();
  return doc.output('blob');
}

export async function yearPdf(r: YearReport, x: ReportText): Promise<Blob> {
  const doc = await newDoc();
  const period = String(r.year);
  const w = new Writer(doc, x, x.t('report.kickerYear'), period);
  doc.setProperties({ title: `Finanzas · ${r.year}`, creator: 'Finanzas' });
  w.background();
  w.pageHeader();
  w.hero(x.t('report.kickerYear'), period, x.t('report.yearLine', { date: x.today }));
  const shortLabel = (q: EvolutionPoint) => x.monthShort(q.month).slice(0, 3);
  if (!r.count) {
    w.emptyState(x.t('report.emptyTitle'), x.t('report.emptySubYear'));
    if (r.goals.length) {
      w.sectionTitle(x.t('report.goals'), 25);
      w.goals(r.goals, x.t('report.contributedYear'));
    }
  } else {
    w.sectionTitle(x.t('report.summary'), 60);
    w.summary({ income: r.income, spent: r.spent, saved: r.saved, net: r.net, balance: r.balance, rate: r.income ? r.savingsRate : null }, x.t('report.balanceEndYear'));
    w.sectionTitle(x.t('report.indicators'), 50);
    w.indicators({ income: r.income, spent: r.spent, saved: r.saved, net: r.net, rate: r.income ? r.savingsRate : null, top: r.byCategory[0] ?? null, comparison: r.comparison }, r.comparison ? String(r.comparison.label.year) : '');
    w.sectionTitle(x.t('report.distribution'), 62);
    if (r.byCategory.length) w.donut(r.byCategory);
    else w.emptyState(x.t('report.noExpenses'), x.t('report.noExpensesSub'));
    w.sectionTitle(x.t('report.evolution'), 72);
    w.evolutionBars(r.evolution, shortLabel);
    w.balanceLine(r.evolution, shortLabel);
    if (r.goals.length) {
      w.sectionTitle(x.t('report.goals'), 25);
      w.goals(r.goals, x.t('report.contributedYear'));
    }
    const shown = r.movements.length > YEAR_MOVEMENTS ? [...r.movements].sort((a, b) => b.amount - a.amount).slice(0, YEAR_MOVEMENTS).sort((a, b) => a.date.localeCompare(b.date)) : r.movements;
    w.sectionTitle(r.movements.length > YEAR_MOVEMENTS ? x.t('report.movementsTop', { n: YEAR_MOVEMENTS, total: r.count }) : x.t('report.movementsTitle', { n: r.count }), 35);
    w.movements(shown);
  }
  w.note(x.t('report.note'));
  w.footers();
  return doc.output('blob');
}
