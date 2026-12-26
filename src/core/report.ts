// Datos de los informes PDF (mensual y anual). Lógica pura: solo cifras de movimientos
// registrados (confirmados); los fijos pendientes no son movimientos y no aparecen.
import { expenseCategories, isSavingCategory } from './categories';
import { goalMovementsNet, withContributions } from './goals';
import { ratio } from './money';
import { periodRange } from './dates';
import { monthlySummaries, summarize, transactionsInPeriod } from './stats';
import type { AppData, CategoryId, Cents, SavingsGoal, Transaction } from './types';

export type CategoryLine = { id: CategoryId; amount: Cents; share: number };

/** Importe de una subcategoría (para las tablas del Excel). */
export type SubLine = { type: Transaction['type']; categoryId: CategoryId; subcategory: string; amount: Cents; count: number };
/** Grupo de un movimiento: ingreso, gasto (consumo) o ahorro (categorías de ahorro e inversión). */
export type MovementGroup = 'ingreso' | 'gasto' | 'ahorro';

/** Totales por categoría y subcategoría, de mayor a menor dentro de cada tipo. */
export function subcategoryLines(list: readonly Transaction[]): SubLine[] {
  const m = new Map<string, SubLine>();
  for (const t of list) {
    const k = `${t.type}|${t.categoryId}|${t.subcategory}`;
    const cur = m.get(k) ?? { type: t.type, categoryId: t.categoryId, subcategory: t.subcategory, amount: 0, count: 0 };
    cur.amount += t.amount;
    cur.count += 1;
    m.set(k, cur);
  }
  return [...m.values()].sort((a, b) => a.type.localeCompare(b.type) || b.amount - a.amount);
}

/** Cifras de un tramo (mes o año): gastos = consumo; ahorro = lo apartado a objetivos, ahorro e inversión. */
export type Figures = { income: Cents; spent: Cents; saved: Cents; net: Cents };
/** Un punto de la evolución: un mes con sus cifras y el saldo al cerrarlo. */
export type EvolutionPoint = Figures & { year: number; month: number; balance: Cents; hasData: boolean };
/** Comparativa con el periodo anterior: solo si el anterior tiene movimientos (no se inventa). */
export type Comparison = { previous: Figures; label: { year: number; month?: number } } | null;
export type GoalLine = { goal: SavingsGoal; contributed: Cents; saved: Cents; progress: number };

export type MonthReport = {
  year: number;
  month: number;
  from: string;
  to: string; // exclusivo
  income: Cents;
  expenses: Cents; // todos los gastos, aportaciones a objetivos incluidas
  /** Consumo (sin lo apartado a objetivos, ahorro e inversión). */
  spent: Cents;
  /** Lo apartado a objetivos, ahorro e inversión en el periodo. */
  saved: Cents;
  net: Cents; // ingresos − gastos
  /** Saldo acumulado al cerrar el periodo (ahorros iniciales + neto de todo hasta entonces). */
  balance: Cents;
  savingsRate: number;
  byCategory: CategoryLine[];
  /** Movimientos más grandes (gastos e ingresos). */
  top: Transaction[];
  /** Todos los movimientos del periodo, por fecha. */
  movements: Transaction[];
  /** Grupo de cada movimiento del periodo (por id). */
  groups: Record<string, MovementGroup>;
  /** Totales por subcategoría del periodo. */
  bySubcategory: SubLine[];
  /** Saldo al empezar el periodo (saldo al cierre − balance del periodo). */
  openingBalance: Cents;
  count: number;
  goals: GoalLine[];
  /** Los seis últimos meses hasta este (incluido), para la evolución. */
  evolution: EvolutionPoint[];
  comparison: Comparison;
};

export type YearReport = {
  year: number;
  income: Cents;
  expenses: Cents;
  spent: Cents;
  saved: Cents;
  net: Cents;
  /** Saldo al cerrar el año (ahorros iniciales + neto de todo hasta entonces). */
  balance: Cents;
  savingsRate: number;
  months: { month: number; income: Cents; expenses: Cents; net: Cents }[];
  /** Los doce meses con sus cifras y el saldo al cerrar cada uno (hasData: falso si no hubo movimientos). */
  evolution: EvolutionPoint[];
  movements: Transaction[];
  groups: Record<string, MovementGroup>;
  bySubcategory: SubLine[];
  openingBalance: Cents;
  comparison: Comparison;
  /** Neto acumulado mes a mes (null en los meses que aún no han empezado). */
  cumulative: (Cents | null)[];
  byCategory: CategoryLine[];
  goals: GoalLine[];
  bestMonth: number | null;
  worstMonth: number | null;
  averageExpenses: Cents;
  count: number;
};

const byCategoryOf = (byBucket: Record<CategoryId, Cents>, cats: AppData['profile']['categories']): CategoryLine[] => {
  const total = Object.values(byBucket).reduce((a, b) => a + b, 0);
  return expenseCategories(cats)
    .map((c) => ({ id: c.id, amount: byBucket[c.id] ?? 0, share: ratio(byBucket[c.id] ?? 0, total) }))
    .filter((l) => l.amount > 0)
    .sort((a, b) => b.amount - a.amount);
};

/** Aportaciones netas a cada objetivo en un rango de fechas y su estado actual. */
function goalLines(d: AppData, from: string, to: string): GoalLine[] {
  const inRange = d.transactions.filter((t) => t.goalId && t.date >= from && t.date < to);
  const withSaved = withContributions(d.goals, d.transactions);
  return withSaved
    .map((g) => ({ goal: g, contributed: goalMovementsNet(g.id, inRange), saved: g.saved, progress: Math.min(1, ratio(g.saved, g.target)) }))
    .filter((l) => l.contributed !== 0 || !l.goal.finishedAt);
}

/** Cifras y saldo de un mes. */
function monthPoint(d: AppData, year: number, month: number, now: Date): EvolutionPoint {
  const S = d.profile.monthStartDay;
  const s = summarize(d.transactions, d.profile, { year, month }, now);
  const { to } = periodRange({ year, month }, S);
  const count = transactionsInPeriod(d.transactions, { year, month, startDay: S }).length;
  return { year, month, income: s.income, spent: s.spent, saved: s.setAside, net: s.income - s.spent - s.setAside, balance: (d.profile.savingsBalance ?? 0) + netUntil(d.transactions, to), hasData: count > 0 };
}

const groupsOf = (list: readonly Transaction[], cats: AppData['profile']['categories']): Record<string, MovementGroup> =>
  Object.fromEntries(list.map((t) => [t.id, t.type === 'ingreso' ? 'ingreso' : isSavingCategory(cats, t.categoryId) ? 'ahorro' : 'gasto']));

const byDate = (a: Transaction, b: Transaction) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);

const netUntil = (txs: readonly Transaction[], to: string) => txs.reduce((s, t) => (t.date < to ? s + (t.type === 'ingreso' ? t.amount : -t.amount) : s), 0);

export function monthReport(d: AppData, year: number, month: number, now: Date): MonthReport {
  const S = d.profile.monthStartDay;
  const { from, to } = periodRange({ year, month }, S);
  const s = summarize(d.transactions, d.profile, { year, month }, now);
  const list = transactionsInPeriod(d.transactions, { year, month, startDay: S });
  const expenses = s.spent + s.setAside;
  const evolution = Array.from({ length: 6 }, (_, i) => {
    const k = year * 12 + month - 5 + i;
    return monthPoint(d, Math.floor(k / 12), k % 12, now);
  });
  const prev = evolution[4];
  return {
    year,
    month,
    spent: s.spent,
    saved: s.setAside,
    movements: [...list].sort(byDate),
    groups: groupsOf(list, d.profile.categories),
    bySubcategory: subcategoryLines(list),
    evolution,
    comparison: prev.hasData ? { previous: { income: prev.income, spent: prev.spent, saved: prev.saved, net: prev.net }, label: { year: prev.year, month: prev.month } } : null,
    from,
    to,
    income: s.income,
    expenses,
    net: s.income - expenses,
    balance: (d.profile.savingsBalance ?? 0) + netUntil(d.transactions, to),
    openingBalance: (d.profile.savingsBalance ?? 0) + netUntil(d.transactions, from),
    savingsRate: ratio(s.income - expenses, s.income),
    byCategory: byCategoryOf(s.byBucket, d.profile.categories),
    top: [...list].sort((a, b) => b.amount - a.amount).slice(0, 10),
    count: list.length,
    goals: goalLines(d, from, to),
  };
}

export function yearReport(d: AppData, year: number, now: Date): YearReport {
  const S = d.profile.monthStartDay;
  const { from, to } = periodRange({ year }, S);
  const s = summarize(d.transactions, d.profile, { year }, now);
  const months = monthlySummaries(d.transactions, d.profile, year, now).map((m, i) => ({ month: i, income: m.income, expenses: m.spent + m.setAside, net: m.income - m.spent - m.setAside }));
  const started = months.map((_, i) => periodRange({ year, month: i }, S).from <= now.toISOString().slice(0, 10));
  let acc = 0;
  const cumulative = months.map((m, i) => (started[i] ? (acc += m.net) : null));
  const withData = months.filter((m) => m.income || m.expenses);
  const best = withData.length ? withData.reduce((a, b) => (b.net > a.net ? b : a)) : null;
  const worst = withData.length ? withData.reduce((a, b) => (b.net < a.net ? b : a)) : null;
  const expenses = s.spent + s.setAside;
  const evolution = Array.from({ length: 12 }, (_, i) => monthPoint(d, year, i, now));
  const ps = summarize(d.transactions, d.profile, { year: year - 1 }, now);
  const prevCount = transactionsInPeriod(d.transactions, { year: year - 1, startDay: S }).length;
  return {
    year,
    income: s.income,
    expenses,
    spent: s.spent,
    saved: s.setAside,
    balance: (d.profile.savingsBalance ?? 0) + netUntil(d.transactions, to),
    openingBalance: (d.profile.savingsBalance ?? 0) + netUntil(d.transactions, from),
    evolution,
    movements: [...transactionsInPeriod(d.transactions, { year, startDay: S })].sort(byDate),
    groups: groupsOf(transactionsInPeriod(d.transactions, { year, startDay: S }), d.profile.categories),
    bySubcategory: subcategoryLines(transactionsInPeriod(d.transactions, { year, startDay: S })),
    comparison: prevCount ? { previous: { income: ps.income, spent: ps.spent, saved: ps.setAside, net: ps.income - ps.spent - ps.setAside }, label: { year: year - 1 } } : null,
    net: s.income - expenses,
    savingsRate: ratio(s.income - expenses, s.income),
    months,
    cumulative,
    byCategory: byCategoryOf(s.byBucket, d.profile.categories),
    goals: goalLines(d, from, to),
    bestMonth: best ? best.month : null,
    worstMonth: worst && worst !== best ? worst.month : null,
    averageExpenses: withData.length ? Math.round(expenses / withData.length) : 0,
    count: transactionsInPeriod(d.transactions, { year, startDay: S }).length,
  };
}
