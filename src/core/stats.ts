// Fórmulas financieras de la app. Todas las cifras de las pantallas salen de aquí.
// Importes en céntimos. «Gastado» = consumo (sin Objetivos ni Inversión); «apartado» = lo
// enviado a Objetivos e Inversión; «ahorro neto» = ingresos − todos los gastos, apartado
// incluido (decisión 37: las aportaciones a objetivos son gasto del mes).
import { expenseCategories, isSavingCategory } from './categories';
import { daysInMonth, monthsElapsed, parseISODate, periodRange, weekdayMondayFirst } from './dates';
import { ratio } from './money';
import type { Allocation, BucketId, CategoryDef, Cents, ISODate, Period, Profile, Transaction } from './types';

/** Gasto de consumo: no es ingreso ni dinero apartado (Objetivos, Inversión). */
const consumptionOf = (cats: readonly CategoryDef[]) => (t: Transaction) => t.type === 'gasto' && !isSavingCategory(cats, t.categoryId);

export type PeriodSummary = {
  income: Cents;
  spent: Cents; // consumo: partidas que no son ahorro
  setAside: Cents; // enviado a ahorro e inversión
  saved: Cents; // ahorro neto: ingresos − consumo − apartado (puede ser negativo)
  left: Cents; // lo que queda sin asignar: ingresos − consumo − apartado
  savingsRate: number; // ahorro neto / ingresos (0 si no hay ingresos)
  /** Parte de los ingresos ya usada en consumo y apartado (0 a 1). */
  incomeUsed: number;
  byBucket: Record<BucketId, Cents>;
  /** Base para el presupuesto: ingresos reales o, si no hay, el ingreso previsto. */
  budgetBase: Cents;
};

export function inPeriod(t: Transaction, p: Period): boolean {
  const { from, to } = periodRange(p, p.startDay);
  return t.date >= from && t.date < to;
}

export const transactionsInPeriod = (txs: readonly Transaction[], p: Period): Transaction[] => {
  const { from, to } = periodRange(p, p.startDay);
  return txs.filter((t) => t.date >= from && t.date < to);
};

/** Ahorro del calendario mensual: ingresos − gastos (lo apartado a objetivos no resta: se ahorra). */
export const incomeMinusSpent = (s: Pick<PeriodSummary, 'income' | 'spent'>): Cents => s.income - s.spent;

/**
 * Resumen de un periodo. Usa el día de inicio del mes financiero del perfil salvo que el
 * periodo indique otro (el calendario usa meses naturales).
 */
export function summarize(txs: readonly Transaction[], profile: Profile, p: Period, now: Date): PeriodSummary {
  const list = transactionsInPeriod(txs, { ...p, startDay: p.startDay ?? profile.monthStartDay });
  const cats = expenseCategories(profile.categories);
  const byBucket: Record<BucketId, Cents> = Object.fromEntries(cats.map((c) => [c.id, 0]));
  let income = 0;
  let spent = 0;
  let setAside = 0;
  for (const t of list) {
    if (t.type === 'ingreso') {
      income += t.amount;
      continue;
    }
    byBucket[t.categoryId] = (byBucket[t.categoryId] ?? 0) + t.amount;
    if (isSavingCategory(profile.categories, t.categoryId)) setAside += t.amount;
    else spent += t.amount;
  }
  const months = p.month === undefined ? monthsElapsed(p.year, now) : 1;
  const saved = income - spent - setAside;
  return {
    income,
    spent,
    setAside,
    saved,
    left: income - spent - setAside,
    savingsRate: ratio(saved, income),
    incomeUsed: Math.min(1, ratio(spent + setAside, income)),
    byBucket,
    budgetBase: income > 0 ? income : profile.monthlyIncome * months,
  };
}

export type BudgetLine = {
  bucketId: BucketId;
  spent: Cents;
  target: Cents;
  /** spent / target. */
  usage: number;
  /** Gasto por encima de lo previsto (solo partidas de consumo). */
  over: boolean;
  /** Ahorro o inversión que ya llega a su objetivo. */
  reached: boolean;
};

export function budgetLines(s: PeriodSummary, allocation: Allocation, cats: readonly CategoryDef[]): BudgetLine[] {
  return expenseCategories(cats).map((b) => {
    const target = Math.round((s.budgetBase * (allocation[b.id] ?? 0)) / 100);
    const spent = s.byBucket[b.id] ?? 0;
    return {
      bucketId: b.id,
      spent,
      target,
      usage: ratio(spent, target),
      over: !b.isSaving && spent > target,
      reached: b.isSaving && target > 0 && spent >= target,
    };
  });
}

/** Presupuesto total de consumo (partidas que no son ahorro). */
export const consumptionBudget = (lines: BudgetLine[], cats: readonly CategoryDef[]): Cents =>
  lines.filter((l) => !isSavingCategory(cats, l.bucketId)).reduce((s, l) => s + l.target, 0);

export type SpendingPace = {
  days: number;
  isCurrentMonth: boolean;
  /** Consumo acumulado día a día; null en los días que aún no han llegado. */
  cumulative: (Cents | null)[];
  /** Ritmo ideal: presupuesto repartido por igual entre los días del mes. */
  ideal: Cents[];
  budget: Cents;
  spentSoFar: Cents;
  /** Cómo cerraría el mes si se sigue al mismo ritmo. */
  projection: Cents;
};

export function spendingPace(txs: readonly Transaction[], cats: readonly CategoryDef[], year: number, month: number, budget: Cents, now: Date): SpendingPace {
  const isConsumption = consumptionOf(cats);
  const days = daysInMonth(year, month);
  const isCurrentMonth = now.getFullYear() === year && now.getMonth() === month;
  const isFuture = year > now.getFullYear() || (year === now.getFullYear() && month > now.getMonth());
  const upTo = isCurrentMonth ? now.getDate() : isFuture ? 0 : days;
  const daily = new Array<Cents>(days).fill(0);
  for (const t of transactionsInPeriod(txs, { year, month })) if (isConsumption(t)) daily[parseISODate(t.date).day - 1] += t.amount;
  let acc = 0;
  const cumulative = daily.map((v, i) => (i < upTo ? (acc += v) : null));
  return {
    days,
    isCurrentMonth,
    cumulative,
    ideal: daily.map((_, i) => Math.round((budget * (i + 1)) / days)),
    budget,
    spentSoFar: acc,
    projection: upTo ? Math.round((acc / upTo) * days) : 0,
  };
}

export type SubcategoryTotal = { categoryId: BucketId; subcategory: string; amount: Cents };

/** Subcategorías de consumo con más gasto, de mayor a menor. */
export function topSubcategories(txs: readonly Transaction[], cats: readonly CategoryDef[], limit = 6): SubcategoryTotal[] {
  const isConsumption = consumptionOf(cats);
  const map = new Map<string, SubcategoryTotal>();
  for (const t of txs) {
    if (!isConsumption(t)) continue;
    const key = `${t.categoryId}|${t.subcategory}`;
    const cur = map.get(key) ?? { categoryId: t.categoryId, subcategory: t.subcategory, amount: 0 };
    cur.amount += t.amount;
    map.set(key, cur);
  }
  return [...map.values()].sort((a, b) => b.amount - a.amount).slice(0, limit);
}

/** Consumo por día de la semana (0 = lunes) y el día más caro (null si no hay gasto). */
export function weekdaySpending(txs: readonly Transaction[], cats: readonly CategoryDef[]): { totals: Cents[]; maxIndex: number | null } {
  const isConsumption = consumptionOf(cats);
  const totals = new Array<Cents>(7).fill(0);
  for (const t of txs) if (isConsumption(t)) totals[weekdayMondayFirst(t.date)] += t.amount;
  const max = Math.max(...totals);
  return { totals, maxIndex: max > 0 ? totals.indexOf(max) : null };
}

/** Resumen de cada mes del año (12 elementos). */
export const monthlySummaries = (txs: readonly Transaction[], profile: Profile, year: number, now: Date, startDay?: number): PeriodSummary[] =>
  Array.from({ length: 12 }, (_, month) => summarize(txs, profile, { year, month, startDay }, now));

/** Ahorro acumulado mes a mes; null en los meses que aún no han empezado. */
export function cumulativeSavings(months: PeriodSummary[], elapsed: number): (Cents | null)[] {
  let acc = 0;
  return months.map((m, i) => (i < elapsed ? (acc += m.saved) : null));
}

/** Camino lineal hacia el objetivo de ahorro anual (12 elementos). */
export const goalPath = (goal: Cents): Cents[] => Array.from({ length: 12 }, (_, i) => Math.round((goal * (i + 1)) / 12));

export type SavingsLevel = 'sin-datos' | 'negativo' | 'bajo' | 'medio' | 'alto';

export function savingsLevel(s: PeriodSummary): SavingsLevel {
  if (s.income <= 0) return 'sin-datos';
  if (s.savingsRate < 0) return 'negativo';
  if (s.savingsRate < 0.1) return 'bajo';
  if (s.savingsRate < 0.25) return 'medio';
  return 'alto';
}

export type YearRecords = {
  bestMonth: { month: number; saved: Cents };
  priciestMonth: { month: number; spent: Cents };
  averageSpent: Cents;
  averageIncome: Cents;
};

/** Récords del año entre los meses con ingresos. null si no hay ninguno. */
export function yearRecords(months: PeriodSummary[], year: PeriodSummary, elapsed: number): YearRecords | null {
  const valid = months.map((m, month) => ({ m, month })).filter((x) => x.m.income > 0);
  if (!valid.length) return null;
  const best = valid.reduce((a, b) => (b.m.saved > a.m.saved ? b : a));
  const priciest = valid.reduce((a, b) => (b.m.spent > a.m.spent ? b : a));
  const n = Math.max(1, elapsed);
  return {
    bestMonth: { month: best.month, saved: best.m.saved },
    priciestMonth: { month: priciest.month, spent: priciest.m.spent },
    averageSpent: Math.round(year.spent / n),
    averageIncome: Math.round(year.income / n),
  };
}

/** Reparto real de las salidas por partida, en % (suma 100 si hay salidas). */
export function realAllocation(s: PeriodSummary): Allocation {
  const ids = Object.keys(s.byBucket);
  const total = ids.reduce((sum, id) => sum + s.byBucket[id], 0);
  return Object.fromEntries(ids.map((id) => [id, total ? (s.byBucket[id] / total) * 100 : 0]));
}

/** Variación respecto a otro valor (0,5 = +50 %). null si no hay con qué comparar. */
export const change = (current: number, previous: number): number | null => (previous ? (current - previous) / previous : null);

export type DayTotal = { spent: Cents; income: Cents; count: number };

/** Totales por día de un mes natural (consumo e ingresos). */
export function dayTotals(txs: readonly Transaction[], cats: readonly CategoryDef[], year: number, month: number): Map<ISODate, DayTotal> {
  const isConsumption = consumptionOf(cats);
  const map = new Map<ISODate, DayTotal>();
  for (const t of transactionsInPeriod(txs, { year, month })) {
    const d = map.get(t.date) ?? { spent: 0, income: 0, count: 0 };
    if (t.type === 'ingreso') d.income += t.amount;
    else if (isConsumption(t)) d.spent += t.amount;
    d.count++;
    map.set(t.date, d);
  }
  return map;
}

/** Intensidad de gasto de un día respecto al día más caro del mes (0 a 3; -1 sin gasto). */
export function spendIntensity(spent: Cents, maxSpent: Cents): -1 | 0 | 1 | 2 | 3 {
  if (spent <= 0 || maxSpent <= 0) return -1;
  return Math.min(3, Math.floor((spent / maxSpent) * 4)) as 0 | 1 | 2 | 3;
}

/** Movimientos más recientes primero (por fecha y, dentro del día, por hora de creación). */
export const sortRecentFirst = (txs: readonly Transaction[]): Transaction[] =>
  [...txs].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

/** Número de movimientos de cada mes del año (12 elementos). */
export function monthlyActivity(txs: readonly Transaction[], year: number): number[] {
  const counts = new Array<number>(12).fill(0);
  for (const t of transactionsInPeriod(txs, { year })) counts[parseISODate(t.date).month]++;
  return counts;
}

/** Meses con más movimientos (los `n` primeros, solo si tienen alguno), de más a menos. */
export const mostActiveMonths = (counts: number[], n = 3): number[] =>
  counts
    .map((c, m) => ({ c, m }))
    .filter((x) => x.c > 0)
    .sort((a, b) => b.c - a.c || a.m - b.m)
    .slice(0, n)
    .map((x) => x.m);
