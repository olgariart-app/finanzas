// Informe en Excel (mensual o anual), con la misma línea que el PDF: turquesa de acento, verde
// para ingresos, rojo para gastos, tipografía limpia y jerarquía clara. Cinco hojas:
// - Resumen: cifras del periodo (fórmulas que suman la hoja Movimientos), indicadores,
//   comparativa con el periodo anterior (si tiene datos) y dona de gastos.
// - Categorías: gastos por categoría (importe, % y barras), desglose por subcategoría e ingresos.
// - Evolución: ingresos, gastos, ahorro, balance y saldo por mes, con gráficos de columnas y línea.
// - Objetivos (si hay): meta, acumulado, pendiente y progreso.
// - Movimientos: todos los del periodo, con filtro y cabecera fija.
// Las cifras salen de core/report.ts (solo movimientos registrados). Los totales son fórmulas
// con su resultado ya guardado: si se edita un movimiento, el libro se recalcula.
import { addDays } from '../../core/dates';
import type { CategoryLine, EvolutionPoint, MonthReport, MovementGroup, YearReport } from '../../core/report';
import type { CategoryId, Cents, Transaction } from '../../core/types';
import { absRange, ref, Workbook, type Sheet, type Style } from './xlsx';

export type ExcelText = {
  t: (key: string, params?: Record<string, string | number>) => string;
  category: (id: CategoryId) => string;
  categoryColor: (id: CategoryId) => string;
  sub: (key: string) => string;
  description: (t: Transaction) => string;
  monthYear: (y: number, m: number) => string;
  monthShort: (m: number) => string;
  fullDate: (iso: string) => string;
  /** Formato de moneda de Excel, p. ej. '#,##0.00 "€"'. */
  moneyFmt: string;
  /** Formato de fecha de Excel, p. ej. 'dd/mm/yyyy'. */
  dateFmt: string;
  appVersion: string;
  today: string;
};

// Paleta del PDF (tema claro).
const INK = '1C2426';
const MUTED = '687478';
const LINE = 'DEE5E7';
const GREEN = '168A55';
const RED = 'C93A38';
const ACCENT = '0B968C';
const ACCENT_DEEP = '0B7D75';
const ACCENT_SOFT = 'E3F6F3';
const ZEBRA = 'F6F9F9';

const hex = (c: string) => (/^#?[0-9a-f]{6}$/i.test(c) ? c.replace('#', '').toUpperCase() : '9AA5A8');
/** Fecha ISO → número de serie de Excel. */
const serial = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86_400_000;
};
const eur = (c: Cents) => Math.round(c) / 100;

type S = Record<string, Style>;
function styles(x: ExcelText): S {
  const money = x.moneyFmt;
  return {
    kicker: { bold: true, size: 9, color: ACCENT },
    title: { bold: true, size: 20, color: INK },
    sub: { size: 10, color: MUTED },
    section: { bold: true, size: 13, color: INK, border: 'bottom', borderColor: ACCENT, borderStyle: 'medium' },
    th: { bold: true, size: 10, color: 'FFFFFF', fill: ACCENT_DEEP, valign: 'center' },
    thR: { bold: true, size: 10, color: 'FFFFFF', fill: ACCENT_DEEP, align: 'right', valign: 'center' },
    td: { size: 10, color: INK, border: 'bottom', borderColor: LINE },
    tdZ: { size: 10, color: INK, border: 'bottom', borderColor: LINE, fill: ZEBRA },
    tdMuted: { size: 10, color: MUTED, border: 'bottom', borderColor: LINE },
    money: { size: 10, color: INK, numFmt: money, border: 'bottom', borderColor: LINE },
    moneyPos: { size: 10, color: GREEN, numFmt: money, border: 'bottom', borderColor: LINE },
    moneyNeg: { size: 10, color: RED, numFmt: money, border: 'bottom', borderColor: LINE },
    moneySave: { size: 10, color: ACCENT_DEEP, numFmt: money, border: 'bottom', borderColor: LINE },
    pct: { size: 10, color: INK, numFmt: '0.0%', border: 'bottom', borderColor: LINE },
    pctMuted: { size: 10, color: MUTED, numFmt: '0.0%', border: 'bottom', borderColor: LINE },
    date: { size: 10, color: MUTED, numFmt: x.dateFmt, border: 'bottom', borderColor: LINE, align: 'left' },
    totalLabel: { bold: true, size: 10, color: INK, border: 'top', borderColor: INK },
    totalMoney: { bold: true, size: 10, color: INK, numFmt: money, border: 'top', borderColor: INK },
    totalPct: { bold: true, size: 10, color: INK, numFmt: '0.0%', border: 'top', borderColor: INK },
    kpiLabel: { size: 10, color: MUTED, border: 'bottom', borderColor: LINE },
    kpiBig: { bold: true, size: 16, numFmt: money, color: INK },
    kpiBigLabel: { bold: true, size: 11, color: INK },
    note: { italic: true, size: 9, color: MUTED, wrap: true, valign: 'top' },
    chip: { fill: 'FFFFFF' },
    tag: { bold: true, size: 9, color: ACCENT_DEEP, fill: ACCENT_SOFT, align: 'center' },
  };
}

/** Cabecera de hoja: marca, título y línea del periodo. */
function header(sh: Sheet, st: S, kicker: string, title: string, sub: string, span: number) {
  sh.set(0, 0, { v: `FINANZAS · ${kicker.toLocaleUpperCase()}`, s: st.kicker }).height(0, 18);
  sh.set(0, 1, { v: title, s: st.title }).height(1, 30);
  sh.set(0, 2, { v: sub, s: st.sub });
  sh.merge(0, 1, span, 1);
  sh.merge(0, 2, span, 2);
}

export type ExcelKind = 'month' | 'year';

export function excelReport(r: MonthReport | YearReport, kind: ExcelKind, x: ExcelText): Uint8Array {
  const st = styles(x);
  const T = x.t;
  const period = kind === 'month' ? x.monthYear((r as MonthReport).year, (r as MonthReport).month) : String(r.year);
  const kicker = T(kind === 'month' ? 'report.kickerMonth' : 'report.kickerYear');
  const periodLine = kind === 'month' ? T('report.periodLine', { from: x.fullDate((r as MonthReport).from), to: x.fullDate(addDays((r as MonthReport).to, -1)), date: x.today }) : T('report.yearLine', { date: x.today });
  const wb = new Workbook(`Finanzas · ${period}`);
  const names = { summary: T('excel.sheetSummary'), cats: T('excel.sheetCategories'), evo: T('excel.sheetEvolution'), goals: T('excel.sheetGoals'), movs: T('excel.sheetMovements') };
  const groupLabel: Record<MovementGroup, string> = { ingreso: T('excel.groupIncome'), gasto: T('excel.groupExpense'), ahorro: T('excel.groupSaving') };

  // Las hojas se crean en el orden en que se ven; su contenido se rellena después.
  const sum = wb.addSheet(names.summary);
  const cats = wb.addSheet(names.cats);
  const evo = wb.addSheet(names.evo);
  const goals = r.goals.length ? wb.addSheet(names.goals) : null;
  const movs = wb.addSheet(names.movs);
  sum.tabColor = ACCENT;

  // ---------- Movimientos ----------
  const M0 = 4; // primera fila de datos
  header(movs, st, kicker, `${T('excel.sheetMovements')} · ${period}`, T('report.movementsTitle', { n: r.count }), 8);
  const movHead = [T('report.date'), T('report.concept'), T('report.category'), T('excel.subcategory'), T('report.type'), T('excel.group'), T('report.amount'), T('excel.fixed'), T('excel.confirmedLate')];
  movs.row(M0 - 1, 0, movHead.map((h, i) => ({ v: h, s: i === 6 ? st.thR : st.th }))).height(M0 - 1, 22);
  [12, 30, 18, 20, 11, 11, 14, 8, 16].forEach((w, i) => movs.width(i, w));
  r.movements.forEach((t, i) => {
    const row = M0 + i;
    const g = r.groups[t.id] ?? 'gasto';
    const z = i % 2 === 1;
    const base = z ? st.tdZ : st.td;
    const zs = (s: Style) => (z ? { ...s, fill: ZEBRA } : s);
    movs.row(row, 0, [
      { v: serial(t.date), s: zs(st.date) },
      { v: x.description(t), s: base },
      { v: x.category(t.categoryId), s: base },
      { v: x.sub(t.subcategory), s: zs(st.tdMuted) },
      { v: T(t.type === 'ingreso' ? 'report.typeIncome' : 'report.typeExpense'), s: base },
      { v: groupLabel[g], s: base },
      { v: eur(t.amount), s: zs(g === 'ingreso' ? st.moneyPos : g === 'ahorro' ? st.moneySave : st.moneyNeg) },
      { v: t.recurringId ? T('excel.yes') : '', s: base },
      t.confirmedLate ? { v: serial(t.confirmedLate), s: zs(st.date) } : { v: '', s: base },
    ]);
  });
  const M1 = Math.max(M0, M0 + r.movements.length - 1); // última fila de datos (al menos una)
  if (!r.movements.length) movs.set(1, M0, { v: T('report.emptyTitle'), s: st.tdMuted });
  movs.freeze = { row: M0, col: 0 };
  movs.autoFilter = `A${M0}:I${M1 + 1}`;
  const groupCol = absRange(movs.name, 5, M0, 5, M1);
  const amountCol = absRange(movs.name, 6, M0, 6, M1);
  const sumif = (g: MovementGroup) => `SUMIFS(${amountCol},${groupCol},"${groupLabel[g].replace(/"/g, '""')}")`;

  // ---------- Resumen ----------
  header(sum, st, kicker, period, periodLine, 4);
  [30, 17, 17, 17, 14].forEach((w, i) => sum.width(i, w));
  sum.set(0, 4, { v: T('report.summary'), s: st.section });
  sum.merge(0, 4, 4, 4);
  sum.row(5, 0, [{ v: T('excel.concept'), s: st.th }, { v: T('report.amount'), s: st.thR }]).height(5, 22);
  const kpis: [string, string, number, Style][] = [
    [T('report.income'), sumif('ingreso'), eur(r.income), st.moneyPos],
    [T('report.spent'), sumif('gasto'), eur(r.spent), st.moneyNeg],
    [T('report.saved'), sumif('ahorro'), eur(r.saved), st.moneySave],
  ];
  kpis.forEach(([label, f, v, s], i) => sum.row(6 + i, 0, [{ v: label, s: st.kpiLabel }, { f, v, s }]));
  // B10: balance del periodo (ingresos − gastos − ahorro); B11: tasa de ahorro.
  sum.row(9, 0, [{ v: T('report.netPeriod'), s: st.totalLabel }, { f: 'B7-B8-B9', v: eur(r.net), s: { ...st.totalMoney, color: r.net < 0 ? RED : r.net > 0 ? GREEN : INK } }]);
  sum.row(10, 0, [{ v: T('report.rateTitle'), s: st.kpiLabel }, { f: 'IF(B7=0,"",B10/B7)', v: r.income ? r.net / r.income : '', s: st.pct }]);
  sum.row(11, 0, [{ v: T('excel.openingBalance'), s: st.kpiLabel }, { v: eur(r.openingBalance), s: st.money }]);
  sum.row(12, 0, [{ v: kind === 'month' ? T('report.balanceEnd') : T('report.balanceEndYear'), s: st.totalLabel }, { f: 'B12+B10', v: eur(r.balance), s: st.totalMoney }]);

  // Indicadores
  sum.set(0, 14, { v: T('report.indicators'), s: st.section });
  sum.merge(0, 14, 4, 14);
  const C0 = 5; // primera fila de datos de Categorías (hoja 2)
  const C1 = C0 + Math.max(1, r.byCategory.length) - 1;
  const catNames = absRange(cats.name, 1, C0, 1, C1);
  const catAmounts = absRange(cats.name, 2, C0, 2, C1);
  const top = r.byCategory[0];
  sum.row(15, 0, [
    { v: T('report.topCategory'), s: st.kpiLabel },
    top ? { f: `INDEX(${catNames},MATCH(MAX(${catAmounts}),${catAmounts},0))`, v: x.category(top.id), s: { ...st.td, bold: true } } : { v: '–', s: st.tdMuted },
    top ? { f: `MAX(${catAmounts})`, v: eur(top.amount), s: st.moneyNeg } : { v: '', s: st.td },
  ]);
  sum.row(16, 0, [{ v: T('excel.movementsCount'), s: st.kpiLabel }, { f: `COUNTA(${absRange(movs.name, 0, M0, 0, M1)})`, v: r.count, s: { ...st.td, align: 'left' } }]);

  // Comparativa (solo si el periodo anterior tiene movimientos)
  sum.set(0, 18, { v: T('excel.comparison'), s: st.section });
  sum.merge(0, 18, 4, 18);
  const c = r.comparison;
  if (c) {
    const prevLabel = c.label.month !== undefined ? x.monthYear(c.label.year, c.label.month) : String(c.label.year);
    sum.row(19, 0, [{ v: T('excel.concept'), s: st.th }, { v: period, s: st.thR }, { v: prevLabel, s: st.thR }, { v: T('excel.difference'), s: st.thR }, { v: T('excel.change'), s: st.thR }]).height(19, 22);
    // Que suban los gastos es malo (rojo); que suban ingresos, ahorro o balance, bueno (verde).
    const rows: [string, string, number, number, boolean][] = [
      [T('report.income'), 'B7', eur(r.income), eur(c.previous.income), true],
      [T('report.spent'), 'B8', eur(r.spent), eur(c.previous.spent), false],
      [T('report.saved'), 'B9', eur(r.saved), eur(c.previous.saved), true],
      [T('report.netShort'), 'B10', eur(r.net), eur(c.previous.net), true],
    ];
    rows.forEach(([label, cellRef, now, before, upIsGood], i) => {
      const row = 20 + i;
      const diff = Math.round((now - before) * 100) / 100;
      sum.row(row, 0, [
        { v: label, s: st.kpiLabel },
        { f: cellRef, v: now, s: st.money },
        { v: before, s: st.money },
        { f: `${ref(1, row)}-${ref(2, row)}`, v: diff, s: diff === 0 ? st.money : diff > 0 === upIsGood ? st.moneyPos : st.moneyNeg },
        { f: `IF(${ref(2, row)}=0,"",${ref(3, row)}/ABS(${ref(2, row)}))`, v: before ? diff / Math.abs(before) : '', s: st.pctMuted },
      ]);
    });
  } else sum.set(0, 19, { v: T('report.noComparison'), s: st.note });
  sum.set(0, 25, { v: T('report.note'), s: st.note });
  sum.merge(0, 25, 4, 26);
  sum.height(25, 28);
  sum.set(0, 27, { v: T('report.footer', { version: x.appVersion }), s: st.sub });
  if (r.byCategory.length)
    sum.charts.push(donut(r.byCategory, x, cats.name, C0, C1, [0, 29], [5, 47], T('report.distribution')));

  // ---------- Categorías ----------
  header(cats, st, kicker, `${T('excel.sheetCategories')} · ${period}`, T('report.distribution'), 4);
  [3, 26, 16, 11, 3, 3].forEach((w, i) => cats.width(i, w));
  cats.row(C0 - 1, 0, [{ v: '', s: st.th }, { v: T('report.category'), s: st.th }, { v: T('report.amount'), s: st.thR }, { v: '%', s: st.thR }]).height(C0 - 1, 22);
  if (r.byCategory.length) {
    r.byCategory.forEach((l, i) => {
      const row = C0 + i;
      cats.row(row, 0, [
        { v: '', s: { fill: hex(x.categoryColor(l.id)), border: 'bottom', borderColor: 'FFFFFF' } },
        { v: x.category(l.id), s: st.td },
        { v: eur(l.amount), s: st.money },
        { f: `IF(SUM($C$${C0 + 1}:$C$${C1 + 1})=0,0,${ref(2, row)}/SUM($C$${C0 + 1}:$C$${C1 + 1}))`, v: l.share, s: st.pct },
      ]);
    });
    cats.dataBars.push({ ref: `C${C0 + 1}:C${C1 + 1}`, color: '7CD3C8' });
  } else cats.set(1, C0, { v: T('report.noExpensesSub'), s: st.tdMuted });
  const totalRow = C1 + 1;
  cats.row(totalRow, 1, [{ v: T('report.total'), s: st.totalLabel }, { f: `SUM(C${C0 + 1}:C${C1 + 1})`, v: eur(r.byCategory.reduce((s, l) => s + l.amount, 0)), s: st.totalMoney }, { f: `SUM(D${C0 + 1}:D${C1 + 1})`, v: r.byCategory.length ? 1 : 0, s: st.totalPct }]);
  // Desglose por subcategoría: gastos y, después, ingresos.
  let row = totalRow + 3;
  for (const type of ['gasto', 'ingreso'] as const) {
    const lines = r.bySubcategory.filter((l) => l.type === type);
    cats.set(1, row, { v: T(type === 'gasto' ? 'excel.expensesBySub' : 'excel.incomeBySub'), s: st.section });
    cats.merge(1, row, 4, row);
    row++;
    cats.row(row, 1, [{ v: T('report.category'), s: st.th }, { v: T('excel.subcategory'), s: st.th }, { v: T('excel.count'), s: st.thR }, { v: T('report.amount'), s: st.thR }]).height(row, 22);
    row++;
    const first = row;
    if (!lines.length) cats.set(1, row++, { v: T('excel.none'), s: st.tdMuted });
    for (const l of lines) cats.row(row++, 1, [{ v: x.category(l.categoryId), s: st.td }, { v: x.sub(l.subcategory), s: st.tdMuted }, { v: l.count, s: { ...st.td, align: 'right' } }, { v: eur(l.amount), s: type === 'ingreso' ? st.moneyPos : st.money }]);
    if (lines.length) cats.row(row++, 1, [{ v: T('report.total'), s: st.totalLabel }, { v: '', s: st.totalLabel }, { f: `SUM(D${first + 1}:D${row - 1})`, v: lines.reduce((s, l) => s + l.count, 0), s: { ...st.totalLabel, align: 'right' } }, { f: `SUM(E${first + 1}:E${row - 1})`, v: eur(lines.reduce((s, l) => s + l.amount, 0)), s: st.totalMoney }]);
    row += 2;
  }
  cats.width(4, 16);
  cats.width(3, 13);
  if (r.byCategory.length) cats.charts.push(donut(r.byCategory, x, cats.name, C0, C1, [6, 3], [13, 21], T('report.distribution')));

  // ---------- Evolución ----------
  header(evo, st, kicker, `${T('excel.sheetEvolution')} · ${period}`, kind === 'month' ? T('excel.evoMonthSub') : T('excel.evoYearSub'), 5);
  [16, 15, 15, 15, 15, 16].forEach((w, i) => evo.width(i, w));
  const E0 = 5;
  const pts = r.evolution;
  evo.row(E0 - 1, 0, [T('excel.month'), T('report.income'), T('report.spent'), T('report.saved'), T('report.netShort'), T('excel.balanceEndMonth')].map((h, i) => ({ v: h, s: i ? st.thR : st.th }))).height(E0 - 1, 22);
  const label = (p: EvolutionPoint) => (kind === 'month' ? x.monthYear(p.year, p.month) : capitalize(x.monthShort(p.month)));
  pts.forEach((p, i) => {
    const row = E0 + i;
    const r1 = row + 1;
    evo.row(row, 0, [
      { v: label(p), s: p.hasData ? st.td : st.tdMuted },
      { v: eur(p.income), s: st.moneyPos },
      { v: eur(p.spent), s: st.moneyNeg },
      { v: eur(p.saved), s: st.moneySave },
      { f: `B${r1}-C${r1}-D${r1}`, v: eur(p.net), s: p.net < 0 ? st.moneyNeg : st.money },
      i === 0 ? { v: eur(p.balance), s: st.money } : { f: `F${r1 - 1}+E${r1}`, v: eur(p.balance), s: st.money },
    ]);
  });
  const E1 = E0 + pts.length - 1;
  evo.row(E1 + 1, 0, [
    { v: T('report.total'), s: st.totalLabel },
    { f: `SUM(B${E0 + 1}:B${E1 + 1})`, v: eur(pts.reduce((s, p) => s + p.income, 0)), s: st.totalMoney },
    { f: `SUM(C${E0 + 1}:C${E1 + 1})`, v: eur(pts.reduce((s, p) => s + p.spent, 0)), s: st.totalMoney },
    { f: `SUM(D${E0 + 1}:D${E1 + 1})`, v: eur(pts.reduce((s, p) => s + p.saved, 0)), s: st.totalMoney },
    { f: `SUM(E${E0 + 1}:E${E1 + 1})`, v: eur(pts.reduce((s, p) => s + p.net, 0)), s: st.totalMoney },
    { v: '', s: st.totalLabel },
  ]);
  const evoCats = { ref: absRange(evo.name, 0, E0, 0, E1), values: pts.map(label) };
  const chartTop = E1 + 4;
  evo.charts.push({
    type: 'bar',
    title: T('report.evoBarsTitle'),
    from: [0, chartTop],
    to: [6, chartTop + 17],
    categories: evoCats,
    numFmt: x.moneyFmt,
    series: [
      { name: T('report.income'), ref: absRange(evo.name, 1, E0, 1, E1), values: pts.map((p) => eur(p.income)), color: '22A86A' },
      { name: T('report.spent'), ref: absRange(evo.name, 2, E0, 2, E1), values: pts.map((p) => eur(p.spent)), color: 'E0605E' },
      { name: T('report.saved'), ref: absRange(evo.name, 3, E0, 3, E1), values: pts.map((p) => eur(p.saved)), color: ACCENT },
    ],
  });
  evo.charts.push({
    type: 'line',
    title: T('excel.balanceEndMonth'),
    from: [0, chartTop + 19],
    to: [6, chartTop + 35],
    categories: evoCats,
    numFmt: x.moneyFmt,
    series: [{ name: T('excel.balanceEndMonth'), ref: absRange(evo.name, 5, E0, 5, E1), values: pts.map((p) => eur(p.balance)), color: ACCENT_DEEP }],
  });

  // ---------- Objetivos ----------
  if (goals) {
    header(goals, st, kicker, `${T('excel.sheetGoals')} · ${period}`, T('excel.goalsSub'), 6);
    [26, 14, 14, 14, 12, 16, 14].forEach((w, i) => goals.width(i, w));
    const G0 = 5;
    goals.row(G0 - 1, 0, [T('excel.goal'), T('excel.target'), T('excel.saved'), T('excel.pending'), T('excel.progress'), T('excel.contributed'), T('excel.status')].map((h, i) => ({ v: h, s: i && i < 6 ? st.thR : st.th }))).height(G0 - 1, 22);
    r.goals.forEach((g, i) => {
      const r1 = G0 + i + 1;
      goals.row(G0 + i, 0, [
        { v: g.goal.name, s: { ...st.td, bold: true } },
        { v: eur(g.goal.target), s: st.money },
        { v: eur(g.saved), s: st.moneySave },
        { f: `MAX(0,B${r1}-C${r1})`, v: eur(Math.max(0, g.goal.target - g.saved)), s: st.money },
        { f: `IF(B${r1}=0,0,MIN(1,C${r1}/B${r1}))`, v: g.progress, s: st.pct },
        { v: eur(g.contributed), s: g.contributed > 0 ? st.moneyPos : g.contributed < 0 ? st.moneyNeg : st.money },
        { v: g.goal.finishedAt ? T('report.finished') : g.progress >= 1 ? T('excel.reached') : T('excel.inProgress'), s: st.tag },
      ]);
    });
    goals.dataBars.push({ ref: `E${G0 + 1}:E${G0 + r.goals.length}`, color: '7CD3C8' });
  }

  return wb.bytes();
}

function donut(lines: CategoryLine[], x: ExcelText, sheet: string, c0: number, c1: number, from: [number, number], to: [number, number], title: string) {
  return {
    type: 'doughnut' as const,
    title,
    from,
    to,
    categories: { ref: absRange(sheet, 1, c0, 1, c1), values: lines.map((l) => x.category(l.id)) },
    series: [{ name: title, ref: absRange(sheet, 2, c0, 2, c1), values: lines.map((l) => eur(l.amount)), color: ACCENT }],
    pointColors: lines.map((l) => hex(x.categoryColor(l.id))),
    numFmt: x.moneyFmt,
  };
}

const capitalize = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);
