// Datos de los informes PDF (mensual y anual). Lógica pura: solo cifras de movimientos
// registrados (confirmados); los fijos pendientes no son movimientos y no aparecen.
import { expenseCategories } from './categories';
import { goalMovementsNet, withContributions } from './goals';
import { ratio } from './money';
import { periodRange } from './dates';
import { monthlySummaries, summarize, transactionsInPeriod } from './stats';
import type { AppData, CategoryId, Cents, SavingsGoal, Transaction } from './types';

export type CategoryLine = { id: CategoryId; amount: Cents; share: number };
export type GoalLine = { goal: SavingsGoal; contributed: Cents; saved: Cents; progress: number };

export type MonthReport = {
  year: number;
  month: number;
  from: string;
  to: string; // exclusivo
  income: Cents;
  expenses: Cents; // todos los gastos, aportaciones a objetivos incluidas
  net: Cents; // ingresos − gastos
  /** Saldo acumulado al cerrar el periodo (ahorros iniciales + neto de todo hasta entonces). */
  balance: Cents;
  savingsRate: number;
  byCategory: CategoryLine[];
  /** Movimientos más grandes (gastos e ingresos). */
  top: Transaction[];
  count: number;
  goals: GoalLine[];
};

export type YearReport = {
  year: number;
  income: Cents;
  expenses: Cents;
  net: Cents;
  savingsRate: number;
  months: { month: number; income: Cents; expenses: Cents; net: Cents }[];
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

const netUntil = (txs: readonly Transaction[], to: string) => txs.reduce((s, t) => (t.date < to ? s + (t.type === 'ingreso' ? t.amount : -t.amount) : s), 0);

export function monthReport(d: AppData, year: number, month: number, now: Date): MonthReport {
  const S = d.profile.monthStartDay;
  const { from, to } = periodRange({ year, month }, S);
  const s = summarize(d.transactions, d.profile, { year, month }, now);
  const list = transactionsInPeriod(d.transactions, { year, month, startDay: S });
  const expenses = s.spent + s.setAside;
  return {
    year,
    month,
    from,
    to,
    income: s.income,
    expenses,
    net: s.income - expenses,
    balance: (d.profile.savingsBalance ?? 0) + netUntil(d.transactions, to),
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
  return {
    year,
    income: s.income,
    expenses,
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
