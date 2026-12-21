// Informes PDF mensual y anual, generados en el propio dispositivo con jsPDF (sin servidores).
// Fondo blanco, verde para ingresos y resultados positivos, rojo para gastos y negativos y
// turquesa de acento. Las cifras salen de core/report.ts (solo movimientos registrados).
import { addDays } from '../../core/dates';
import type { MonthReport, YearReport } from '../../core/report';
import type { CategoryId, Cents, Transaction } from '../../core/types';

/** Lo que el informe necesita de la interfaz: textos traducidos y formatos. */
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
};

type RGB = [number, number, number];
const GREEN: RGB = [26, 150, 92];
const RED: RGB = [214, 64, 61];
const ACCENT: RGB = [24, 160, 150];
const INK: RGB = [28, 36, 38];
const MUTED: RGB = [110, 120, 124];
const LINE: RGB = [226, 231, 233];
const SOFT: RGB = [244, 247, 247];

const W = 210;
const H = 297;
const M = 16;

const hexToRgb = (hex: string): RGB => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [150, 160, 165];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Las fuentes estándar del PDF no tienen algunos signos tipográficos: se sustituyen. */
const clean = (s: string) => s.replace(/\u2212/g, '-').replace(/[\u202f\u00a0]/g, ' ').replace(/[\u2026]/g, '...');

type Doc = import('jspdf').jsPDF;

class Writer {
  y = M;
  page = 1;
  constructor(
    readonly doc: Doc,
    readonly x: ReportText,
    readonly title: string,
  ) {}

  color(c: RGB) {
    this.doc.setTextColor(c[0], c[1], c[2]);
  }
  fill(c: RGB) {
    this.doc.setFillColor(c[0], c[1], c[2]);
  }
  stroke(c: RGB) {
    this.doc.setDrawColor(c[0], c[1], c[2]);
  }
  text(s: string, x: number, y: number, opts: { size?: number; bold?: boolean; color?: RGB; align?: 'left' | 'right' | 'center'; maxWidth?: number } = {}) {
    this.doc.setFont('helvetica', opts.bold ? 'bold' : 'normal');
    this.doc.setFontSize(opts.size ?? 10);
    this.color(opts.color ?? INK);
    let str = clean(s);
    if (opts.maxWidth) while (str.length > 3 && this.doc.getTextWidth(str) > opts.maxWidth) str = str.slice(0, -2).trimEnd() + '.';
    this.doc.text(str, x, y, { align: opts.align ?? 'left' });
  }

  header() {
    this.fill(ACCENT);
    this.doc.rect(0, 0, W, 4, 'F');
    this.text('Finanzas', M, M + 2, { size: 11, bold: true, color: ACCENT });
    this.text(this.x.t('report.generated', { date: this.x.today }), W - M, M + 2, { size: 8, color: MUTED, align: 'right' });
    this.text(this.title, M, M + 13, { size: 20, bold: true });
    this.y = M + 22;
  }
  footer() {
    this.stroke(LINE);
    this.doc.setLineWidth(0.2);
    this.doc.line(M, H - 12, W - M, H - 12);
    this.text(this.x.t('report.footer', { version: this.x.appVersion }), M, H - 7, { size: 7.5, color: MUTED });
    this.text(String(this.page), W - M, H - 7, { size: 7.5, color: MUTED, align: 'right' });
  }
  /** Pasa de página si no caben `h` mm. */
  ensure(h: number) {
    if (this.y + h <= H - 18) return;
    this.footer();
    this.doc.addPage();
    this.page++;
    this.y = M + 4;
  }
  section(title: string, h = 20) {
    this.ensure(h + 12);
    this.y += 4;
    this.text(title, M, this.y, { size: 12.5, bold: true });
    this.fill(ACCENT);
    this.doc.rect(M, this.y + 2, 10, 0.8, 'F');
    this.y += 9;
  }
  empty(msg: string) {
    this.text(msg, M, this.y + 2, { size: 9.5, color: MUTED });
    this.y += 9;
  }

  kpis(items: { label: string; value: string; color?: RGB }[]) {
    const gap = 4;
    const w = (W - 2 * M - gap * (items.length - 1)) / items.length;
    this.ensure(24);
    items.forEach((it, i) => {
      const x = M + i * (w + gap);
      this.fill(SOFT);
      this.doc.roundedRect(x, this.y, w, 21, 2.5, 2.5, 'F');
      this.text(it.label, x + 4, this.y + 7, { size: 8, color: MUTED, maxWidth: w - 8 });
      this.text(it.value, x + 4, this.y + 15.5, { size: 12.5, bold: true, color: it.color ?? INK, maxWidth: w - 8 });
    });
    this.y += 27;
  }

  /** Barras horizontales de gasto por categoría. */
  categoryBars(lines: { id: CategoryId; amount: Cents; share: number }[]) {
    if (!lines.length) return this.empty(this.x.t('report.noExpenses'));
    const max = lines[0].amount || 1;
    const labelW = 46;
    const valueW = 34;
    const barW = W - 2 * M - labelW - valueW;
    for (const l of lines) {
      this.ensure(8);
      const col = hexToRgb(this.x.categoryColor(l.id));
      this.fill(col);
      this.doc.circle(M + 1.5, this.y - 1.2, 1.4, 'F');
      this.text(this.x.category(l.id), M + 5, this.y, { size: 9.5, maxWidth: labelW - 6 });
      this.fill(SOFT);
      this.doc.roundedRect(M + labelW, this.y - 3.4, barW, 4, 1.5, 1.5, 'F');
      this.fill(col);
      this.doc.roundedRect(M + labelW, this.y - 3.4, Math.max(1.5, (barW * l.amount) / max), 4, 1.5, 1.5, 'F');
      this.text(`${this.x.euros(l.amount, true)}  ${this.x.percent(l.share)}`, W - M, this.y, { size: 9, align: 'right', color: INK });
      this.y += 7.5;
    }
    this.y += 2;
  }

  /** Tabla sencilla con columnas; `amountCol` se colorea según el signo. */
  table(cols: { title: string; w: number; align?: 'left' | 'right' }[], rows: { cells: string[]; colors?: (RGB | undefined)[] }[]) {
    const head = () => {
      this.ensure(10);
      let x = M;
      for (const c of cols) {
        this.text(c.title, c.align === 'right' ? x + c.w : x, this.y, { size: 8, bold: true, color: MUTED, align: c.align ?? 'left' });
        x += c.w;
      }
      this.stroke(LINE);
      this.doc.setLineWidth(0.2);
      this.doc.line(M, this.y + 2, W - M, this.y + 2);
      this.y += 7;
    };
    head();
    for (const r of rows) {
      if (this.y + 7 > H - 18) {
        this.ensure(20);
        head();
      }
      let x = M;
      cols.forEach((c, i) => {
        this.text(r.cells[i], c.align === 'right' ? x + c.w : x, this.y, { size: 9, color: r.colors?.[i] ?? INK, align: c.align ?? 'left', maxWidth: c.w - 2 });
        x += c.w;
      });
      this.stroke(LINE);
      this.doc.line(M, this.y + 2.4, W - M, this.y + 2.4);
      this.y += 7;
    }
    this.y += 2;
  }

  /** Barras de progreso de objetivos. */
  goals(lines: MonthReport['goals'], contributedLabel: string) {
    if (!lines.length) return this.empty(this.x.t('report.noGoals'));
    for (const g of lines) {
      this.ensure(15);
      this.text(g.goal.name, M, this.y, { size: 10, bold: true, maxWidth: 90 });
      const c = g.contributed;
      this.text(`${contributedLabel}: ${c >= 0 ? '+' : '-'}${this.x.euros(Math.abs(c), true)}`, W - M, this.y, { size: 9, align: 'right', color: c > 0 ? GREEN : c < 0 ? RED : MUTED });
      this.fill(SOFT);
      this.doc.roundedRect(M, this.y + 2.5, W - 2 * M, 3.4, 1.4, 1.4, 'F');
      this.fill(ACCENT);
      this.doc.roundedRect(M, this.y + 2.5, Math.max(1.4, (W - 2 * M) * g.progress), 3.4, 1.4, 1.4, 'F');
      this.text(`${this.x.euros(g.saved)} / ${this.x.euros(g.goal.target)} · ${this.x.percent(g.progress)}${g.goal.finishedAt ? ` · ${this.x.t('report.finished')}` : ''}`, M, this.y + 10.5, { size: 8.5, color: MUTED });
      this.y += 15;
    }
  }

  /** Columnas de ingresos (verde) y gastos (rojo) por mes. */
  monthBars(months: YearReport['months']) {
    const h = 48;
    this.ensure(h + 14);
    const top = this.y;
    const max = Math.max(1, ...months.map((m) => Math.max(m.income, m.expenses)));
    const slot = (W - 2 * M) / 12;
    const bw = slot * 0.32;
    this.stroke(LINE);
    this.doc.setLineWidth(0.2);
    this.doc.line(M, top + h, W - M, top + h);
    months.forEach((m, i) => {
      const x = M + i * slot + slot * 0.16;
      const hi = (h * m.income) / max;
      const he = (h * m.expenses) / max;
      this.fill(GREEN);
      if (hi > 0) this.doc.rect(x, top + h - hi, bw, hi, 'F');
      this.fill(RED);
      if (he > 0) this.doc.rect(x + bw + 0.8, top + h - he, bw, he, 'F');
      this.text(this.x.monthShort(i), M + i * slot + slot / 2, top + h + 5, { size: 7.5, color: MUTED, align: 'center' });
    });
    this.y = top + h + 9;
    this.legend([
      [GREEN, this.x.t('report.income')],
      [RED, this.x.t('report.expenses')],
    ]);
  }

  /** Línea del ahorro neto acumulado, con la línea del cero. */
  savingsLine(values: (Cents | null)[]) {
    const h = 44;
    this.ensure(h + 12);
    const top = this.y;
    const pts = values.map((v, i) => ({ i, v })).filter((p): p is { i: number; v: number } => p.v !== null);
    if (!pts.length) return this.empty(this.x.t('report.noData'));
    const min = Math.min(0, ...pts.map((p) => p.v));
    const max = Math.max(0, ...pts.map((p) => p.v));
    const span = max - min || 1;
    const slot = (W - 2 * M) / 12;
    const yOf = (v: number) => top + h - ((v - min) / span) * h;
    this.stroke(LINE);
    this.doc.setLineWidth(0.3);
    this.doc.line(M, yOf(0), W - M, yOf(0));
    this.text(this.x.euros(max), M, top - 1, { size: 7, color: MUTED });
    this.text(this.x.euros(min), M, top + h + 4, { size: 7, color: MUTED });
    this.stroke(ACCENT);
    this.doc.setLineWidth(0.9);
    for (let k = 1; k < pts.length; k++) this.doc.line(M + pts[k - 1].i * slot + slot / 2, yOf(pts[k - 1].v), M + pts[k].i * slot + slot / 2, yOf(pts[k].v));
    for (const p of pts) {
      this.fill(p.v >= 0 ? GREEN : RED);
      this.doc.circle(M + p.i * slot + slot / 2, yOf(p.v), 1.1, 'F');
    }
    pts.forEach((p) => this.text(this.x.monthShort(p.i), M + p.i * slot + slot / 2, top + h + 8, { size: 7, color: MUTED, align: 'center' }));
    this.y = top + h + 13;
  }

  legend(items: [RGB, string][]) {
    let x = M;
    for (const [c, label] of items) {
      this.fill(c);
      this.doc.rect(x, this.y - 2.6, 3, 3, 'F');
      this.text(label, x + 4.5, this.y, { size: 8, color: MUTED });
      x += 5 + this.doc.getTextWidth(clean(label)) + 8;
    }
    this.y += 6;
  }
}

const signColor = (v: number): RGB => (v > 0 ? GREEN : v < 0 ? RED : INK);
const signed = (x: ReportText, v: Cents) => `${v < 0 ? '-' : v > 0 ? '+' : ''}${x.euros(Math.abs(v), true)}`;

async function newDoc(): Promise<Doc> {
  const { jsPDF } = await import('jspdf');
  return new jsPDF({ unit: 'mm', format: 'a4', compress: true });
}

export async function monthPdf(r: MonthReport, x: ReportText): Promise<Blob> {
  const doc = await newDoc();
  const w = new Writer(doc, x, x.t('report.monthTitle', { period: x.monthYear(r.year, r.month) }));
  doc.setProperties({ title: `Finanzas · ${clean(x.monthYear(r.year, r.month))}`, creator: 'Finanzas' });
  w.header();
  w.text(x.t('report.periodRange', { from: x.fullDate(r.from), to: x.fullDate(addDays(r.to, -1)) }), M, w.y - 2, { size: 9, color: MUTED });
  w.y += 4;
  w.kpis([
    { label: x.t('report.income'), value: x.euros(r.income, true), color: GREEN },
    { label: x.t('report.expenses'), value: x.euros(r.expenses, true), color: RED },
    { label: x.t('report.net'), value: signed(x, r.net), color: signColor(r.net) },
    { label: x.t('report.balance'), value: x.euros(r.balance, true), color: signColor(r.balance) },
  ]);
  w.text(r.income ? x.t('report.rate', { pct: x.percent(r.savingsRate) }) : x.t('report.noIncome'), M, w.y, { size: 9, color: MUTED });
  w.y += 5;
  w.section(x.t('report.byCategory'));
  w.categoryBars(r.byCategory);
  w.section(x.t('report.topMovements'));
  if (!r.top.length) w.empty(x.t('report.noData'));
  else
    w.table(
      [
        { title: x.t('report.date'), w: 24 },
        { title: x.t('report.concept'), w: 70 },
        { title: x.t('report.category'), w: 50 },
        { title: x.t('report.amount'), w: W - 2 * M - 144, align: 'right' },
      ],
      r.top.map((t) => ({
        cells: [x.shortDate(t.date), x.description(t), x.category(t.categoryId), `${t.type === 'ingreso' ? '+' : '-'}${x.euros(t.amount, true)}`],
        colors: [MUTED, INK, MUTED, t.type === 'ingreso' ? GREEN : RED],
      })),
    );
  w.section(x.t('report.goals'));
  w.goals(r.goals, x.t('report.contributedMonth'));
  w.text(x.t('report.note'), M, w.y + 2, { size: 7.5, color: MUTED });
  w.footer();
  return doc.output('blob');
}

export async function yearPdf(r: YearReport, x: ReportText): Promise<Blob> {
  const doc = await newDoc();
  const w = new Writer(doc, x, x.t('report.yearTitle', { year: r.year }));
  doc.setProperties({ title: `Finanzas · ${r.year}`, creator: 'Finanzas' });
  w.header();
  w.kpis([
    { label: x.t('report.income'), value: x.euros(r.income, true), color: GREEN },
    { label: x.t('report.expenses'), value: x.euros(r.expenses, true), color: RED },
    { label: x.t('report.netYear'), value: signed(x, r.net), color: signColor(r.net) },
    { label: x.t('report.rateShort'), value: r.income ? x.percent(r.savingsRate) : '-', color: signColor(r.net) },
  ]);
  w.section(x.t('report.monthly'), 60);
  w.monthBars(r.months);
  w.section(x.t('report.savingsEvolution'), 56);
  w.savingsLine(r.cumulative);
  w.section(x.t('report.byCategory'));
  w.categoryBars(r.byCategory);
  w.section(x.t('report.comparison'));
  w.table(
    [
      { title: x.t('report.month'), w: 40 },
      { title: x.t('report.income'), w: 44, align: 'right' },
      { title: x.t('report.expenses'), w: 44, align: 'right' },
      { title: x.t('report.net'), w: W - 2 * M - 128, align: 'right' },
    ],
    r.months.map((m) => ({
      cells: [x.monthYear(r.year, m.month), x.euros(m.income, true), x.euros(m.expenses, true), signed(x, m.net)],
      colors: [INK, m.income ? GREEN : MUTED, m.expenses ? RED : MUTED, signColor(m.net)],
    })),
  );
  w.section(x.t('report.goals'));
  w.goals(r.goals, x.t('report.contributedYear'));
  w.section(x.t('report.keyData'), 30);
  const rows: [string, string][] = [
    [x.t('report.count'), String(r.count)],
    [x.t('report.avgExpenses'), x.euros(r.averageExpenses, true)],
    [x.t('report.bestMonth'), r.bestMonth !== null ? x.monthYear(r.year, r.bestMonth) : '-'],
    [x.t('report.worstMonth'), r.worstMonth !== null ? x.monthYear(r.year, r.worstMonth) : '-'],
  ];
  w.table(
    [
      { title: '', w: 110 },
      { title: '', w: W - 2 * M - 110, align: 'right' },
    ],
    rows.map(([a, b]) => ({ cells: [a, b] })),
  );
  w.text(x.t('report.note'), M, w.y + 2, { size: 7.5, color: MUTED });
  w.footer();
  return doc.output('blob');
}
