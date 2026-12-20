// Ingresos y gastos fijos: cada mes se registra un movimiento el mismo día.
// Lógica pura: calcula qué meses faltan por registrar a fecha de hoy.
import { daysInMonth, isoDate, parseISODate } from './dates';
import type { ISODate, ISODateTime, MonthKey, RecurringRule, Transaction } from './types';
import type { TransactionInput } from './transactions';

export const monthKeyOf = (year: number, month: number): MonthKey => `${year}-${String(month + 1).padStart(2, '0')}`;
export const parseMonthKey = (k: MonthKey) => ({ year: Number(k.slice(0, 4)), month: Number(k.slice(5, 7)) - 1 });
export function addMonths(k: MonthKey, n: number): MonthKey {
  const { year, month } = parseMonthKey(k);
  const total = year * 12 + month + n;
  return monthKeyOf(Math.floor(total / 12), total % 12);
}

/** Fecha del movimiento de una regla en un mes (último día si el mes es más corto). */
export function occurrenceDate(rule: Pick<RecurringRule, 'dayOfMonth'>, k: MonthKey): ISODate {
  const { year, month } = parseMonthKey(k);
  return isoDate(year, month, Math.min(rule.dayOfMonth, daysInMonth(year, month)));
}

/** Identificador fijo de cada mes de una regla: es imposible registrar dos veces el mismo mes. */
export const occurrenceId = (ruleId: string, k: MonthKey) => `fijo:${ruleId}:${k}`;

/** Meses pendientes de registrar hasta hoy (incluido), en orden. */
export function dueMonths(rule: RecurringRule, today: ISODate): MonthKey[] {
  if (!rule.active) return [];
  const t = parseISODate(today);
  const last = monthKeyOf(t.year, t.month);
  const out: MonthKey[] = [];
  let k = rule.generatedThrough ? addMonths(rule.generatedThrough, 1) : rule.startMonth;
  if (k < rule.startMonth) k = rule.startMonth;
  for (; k <= last; k = addMonths(k, 1)) if (occurrenceDate(rule, k) <= today) out.push(k);
  return out;
}

export function occurrenceTransaction(rule: RecurringRule, k: MonthKey): Transaction {
  const date = occurrenceDate(rule, k);
  return {
    id: occurrenceId(rule.id, k),
    date,
    type: rule.type,
    categoryId: rule.categoryId,
    subcategory: rule.subcategory,
    amount: rule.amount,
    description: rule.description,
    createdAt: `${date}T08:00:00.000Z`,
    recurringId: rule.id,
  };
}

/** Movimientos que faltan y la regla actualizada. */
export function catchUp(rule: RecurringRule, today: ISODate): { transactions: Transaction[]; rule: RecurringRule } {
  const months = dueMonths(rule, today);
  if (!months.length) return { transactions: [], rule };
  return { transactions: months.map((k) => occurrenceTransaction(rule, k)), rule: { ...rule, generatedThrough: months[months.length - 1] } };
}

/** Crea una regla a partir del formulario: se repite el día de la fecha elegida, desde ese mes. */
export function createRule(input: TransactionInput, id: string, createdAt: ISODateTime): RecurringRule {
  const { year, month, day } = parseISODate(input.date);
  return {
    id,
    type: input.type,
    categoryId: input.categoryId,
    subcategory: input.subcategory,
    amount: input.amount ?? 0,
    description: input.description.trim(),
    dayOfMonth: day,
    startMonth: monthKeyOf(year, month),
    generatedThrough: null,
    active: true,
    createdAt,
  };
}

/** Comprueba una regla de una copia. Devuelve el motivo si no es válida. */
export function ruleProblem(r: RecurringRule): string | null {
  if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !r.id) return 'regla fija sin identificador';
  if (r.type !== 'gasto' && r.type !== 'ingreso') return 'regla fija con tipo no válido';
  if (!Number.isInteger(r.amount) || r.amount <= 0) return 'regla fija con importe no válido';
  if (!Number.isInteger(r.dayOfMonth) || r.dayOfMonth < 1 || r.dayOfMonth > 31) return 'regla fija con día no válido';
  if (!/^\d{4}-\d{2}$/.test(r.startMonth)) return 'regla fija sin mes de inicio';
  if (r.generatedThrough !== null && !/^\d{4}-\d{2}$/.test(r.generatedThrough)) return 'regla fija con mes no válido';
  return null;
}
