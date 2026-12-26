// Ingresos y gastos fijos: una previsión que se repite cada mes el mismo día. Cada mes queda
// pendiente hasta que la persona confirma que se ha producido; solo entonces se crea el
// movimiento real (con id fijo por mes, así no se puede confirmar dos veces). Lógica pura.
import { daysInMonth, isoDate, parseISODate } from './dates';
import type { ISODate, ISODateTime, MonthKey, RecurringChange, RecurringRule, Transaction } from './types';
import type { TransactionInput } from './transactions';

export const monthKeyOf = (year: number, month: number): MonthKey => `${year}-${String(month + 1).padStart(2, '0')}`;
export const parseMonthKey = (k: MonthKey) => ({ year: Number(k.slice(0, 4)), month: Number(k.slice(5, 7)) - 1 });
export function addMonths(k: MonthKey, n: number): MonthKey {
  const { year, month } = parseMonthKey(k);
  const total = year * 12 + month + n;
  return monthKeyOf(Math.floor(total / 12), total % 12);
}

/** Configuración de una regla (lo que puede cambiar desde un mes). */
export type RuleConfig = Omit<RecurringChange, 'fromMonth'>;

/**
 * Configuración vigente en un mes: el último cambio con `fromMonth` ≤ mes o, si no hay, la
 * original. Así cada mes usa lo que tocaba entonces (ver decisión 38).
 */
export function configAt(rule: RecurringRule, k: MonthKey): RuleConfig {
  const c = [...(rule.changes ?? [])].filter((x) => x.fromMonth <= k).sort((a, b) => a.fromMonth.localeCompare(b.fromMonth)).pop();
  return c ?? { categoryId: rule.categoryId, subcategory: rule.subcategory, amount: rule.amount, description: rule.description, dayOfMonth: rule.dayOfMonth };
}

/**
 * Cambia la configuración desde un mes (incluido). Los meses anteriores conservan la suya y los
 * movimientos ya confirmados no se tocan. Un cambio desde el mes de inicio sustituye la
 * configuración original. Los cambios posteriores a `from` se descartan (los sustituye este).
 */
export function changeRuleFrom(rule: RecurringRule, from: MonthKey, cfg: RuleConfig): RecurringRule {
  if (from <= rule.startMonth) return { ...rule, ...cfg, changes: [] };
  const changes = (rule.changes ?? []).filter((c) => c.fromMonth < from);
  return { ...rule, changes: [...changes, { fromMonth: from, ...cfg }] };
}

/** Se sigue repitiendo en ese mes: activa y antes de su fin, si lo tiene. */
export const repeatsIn = (rule: Pick<RecurringRule, 'active' | 'stopFrom'>, k: MonthKey): boolean => rule.active && (!rule.stopFrom || k < rule.stopFrom);

/** Deja de repetir desde un mes (incluido). Nunca antes del mes de inicio. */
export const stopRuleFrom = (rule: RecurringRule, from: MonthKey): RecurringRule => ({ ...rule, stopFrom: from < rule.startMonth ? rule.startMonth : from });

/** Vuelve a repetir sin fin. */
export const resumeRule = (rule: RecurringRule): RecurringRule => ({ ...rule, active: true, stopFrom: null });

/** Ha dejado de repetirse (parada de antes o fin ya alcanzado en `k`). */
export const hasEnded = (rule: Pick<RecurringRule, 'active' | 'stopFrom'>, k: MonthKey): boolean => !repeatsIn(rule, k);

/** Fecha del movimiento de una regla en un mes (último día si el mes es más corto). */
export function occurrenceDate(rule: Pick<RecurringRule, 'dayOfMonth'> & Partial<RecurringRule>, k: MonthKey): ISODate {
  const { year, month } = parseMonthKey(k);
  const day = rule.id !== undefined ? configAt(rule as RecurringRule, k).dayOfMonth : rule.dayOfMonth;
  return isoDate(year, month, Math.min(day, daysInMonth(year, month)));
}

/** Identificador fijo de cada mes de una regla: es imposible registrar dos veces el mismo mes. */
export const occurrenceId = (ruleId: string, k: MonthKey) => `fijo:${ruleId}:${k}`;
/** Mes de un movimiento fijo confirmado (por su id «fijo:regla:AAAA-MM»), o null si no lo es. */
export const occurrenceMonthOf = (txId: string): MonthKey | null => /^fijo:.+:(\d{4}-\d{2})$/.exec(txId)?.[1] ?? null;

export function occurrenceTransaction(rule: RecurringRule, k: MonthKey): Transaction {
  const date = occurrenceDate(rule, k);
  const cfg = configAt(rule, k);
  return {
    id: occurrenceId(rule.id, k),
    date,
    type: rule.type,
    categoryId: cfg.categoryId,
    subcategory: cfg.subcategory,
    amount: cfg.amount,
    description: cfg.description,
    createdAt: `${date}T08:00:00.000Z`,
    recurringId: rule.id,
  };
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
    skipped: [],
    changes: [],
    stopFrom: null,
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
  if (r.skipped !== undefined && (!Array.isArray(r.skipped) || r.skipped.some((k) => !/^\d{4}-\d{2}$/.test(k)))) return 'regla fija con meses omitidos no válidos';
  if (r.changes !== undefined && (!Array.isArray(r.changes) || r.changes.some((c) => !/^\d{4}-\d{2}$/.test(c?.fromMonth) || !Number.isInteger(c.amount) || c.amount <= 0 || !Number.isInteger(c.dayOfMonth) || c.dayOfMonth < 1 || c.dayOfMonth > 31)))
    return 'regla fija con cambios no válidos';
  if (r.stopFrom !== undefined && r.stopFrom !== null && !/^\d{4}-\d{2}$/.test(r.stopFrom)) return 'regla fija con fin no válido';
  return null;
}
