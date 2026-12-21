// Búsqueda y filtros de movimientos. Lógica pura: nunca modifica los datos, solo los selecciona.
import { financialMonthOf, previousMonth, toISODate } from './dates';
import { inPeriod, sortRecentFirst } from './stats';
import type { CategoryId, Cents, Transaction, TransactionType } from './types';

export type PeriodFilter = { kind: 'all' } | { kind: 'year'; year: number } | { kind: 'month'; year: number; month: number };

export type TxFilter = {
  text: string;
  type: TransactionType | 'all';
  categoryId: CategoryId | null;
  period: PeriodFilter;
  min: Cents | null;
  max: Cents | null;
};

/** Mes (financiero, si empieza otro día) en curso y el anterior. */
export const thisMonth = (now: Date, startDay = 1): PeriodFilter => ({ kind: 'month', ...financialMonthOf(toISODate(now), startDay) });
export const lastMonth = (now: Date, startDay = 1): PeriodFilter => {
  const c = financialMonthOf(toISODate(now), startDay);
  return { kind: 'month', ...previousMonth(c.year, c.month) };
};

export const emptyFilter = (now: Date, startDay = 1): TxFilter => ({ text: '', type: 'all', categoryId: null, period: thisMonth(now, startDay), min: null, max: null });

export const samePeriod = (a: PeriodFilter, b: PeriodFilter): boolean =>
  a.kind === b.kind && (a.kind === 'all' || (a.year === (b as { year: number }).year && (a.kind === 'year' || a.month === (b as { month: number }).month)));

/** Hay algún filtro distinto del de partida (este mes, sin texto ni más filtros). */
export const hasFilters = (f: TxFilter, now: Date, startDay = 1): boolean =>
  !!f.text.trim() || f.type !== 'all' || f.categoryId !== null || f.min !== null || f.max !== null || !samePeriod(f.period, thisMonth(now, startDay));

/** Minúsculas y sin acentos, para buscar «cafe» y encontrar «Café». */
export const normalize = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

/**
 * Movimientos que cumplen todos los filtros a la vez, más recientes primero.
 * `textOf` da el texto visible de cada movimiento (descripción, subcategoría y categoría
 * traducidas), para que la búsqueda encuentre lo que la persona ve.
 */
export function filterTransactions(txs: readonly Transaction[], f: TxFilter, textOf: (t: Transaction) => string, startDay = 1): Transaction[] {
  const words = normalize(f.text).split(/\s+/).filter(Boolean);
  const p = f.period;
  return sortRecentFirst(
    txs.filter((t) => {
      if (f.type !== 'all' && t.type !== f.type) return false;
      if (f.categoryId !== null && t.categoryId !== f.categoryId) return false;
      if (p.kind !== 'all' && !inPeriod(t, p.kind === 'year' ? { year: p.year, startDay } : { year: p.year, month: p.month, startDay })) return false;
      if (f.min !== null && t.amount < f.min) return false;
      if (f.max !== null && t.amount > f.max) return false;
      if (words.length) {
        const text = normalize(textOf(t));
        if (!words.every((w) => text.includes(w))) return false;
      }
      return true;
    }),
  );
}

/** Totales de una lista: lo que entra y lo que sale. */
export function listTotals(txs: readonly Transaction[]): { income: Cents; out: Cents } {
  let income = 0;
  let out = 0;
  for (const t of txs) if (t.type === 'ingreso') income += t.amount;
  else out += t.amount;
  return { income, out };
}
