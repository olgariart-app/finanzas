// Dinero disponible hasta final de mes y próximos pagos fijos. Lógica pura.
//
// Fuente de verdad: los movimientos registrados y las reglas de ingresos y gastos fijos. Nada se
// guarda calculado: todo se deriva cada vez, así se actualiza solo al crear, editar, borrar o
// deshacer.
//
// Un mes de una regla está «pendiente» si aún no se ha registrado: es posterior al último mes
// registrado de la regla (generatedThrough) y no existe su movimiento (id fijo). Un mes ya
// registrado nunca se vuelve a contar, aunque después se borre su movimiento.
import { addMonths, monthKeyOf, occurrenceDate, occurrenceId, occurrenceTransaction } from './recurring';
import { daysInMonth, parseISODate } from './dates';
import { summarize } from './stats';
import type { Cents, ISODate, ISODateTime, MonthKey, Profile, RecurringRule, Transaction } from './types';

export type Occurrence = {
  rule: RecurringRule;
  month: MonthKey;
  date: ISODate;
  /** Días que faltan hasta la fecha prevista (0 = hoy; negativo si ya pasó y se apuntará al abrir). */
  daysUntil: number;
};

const dayNumber = (d: ISODate) => {
  const { year, month, day } = parseISODate(d);
  return Math.round(Date.UTC(year, month, day) / 86_400_000);
};
export const daysBetween = (from: ISODate, to: ISODate) => dayNumber(to) - dayNumber(from);

/** Primer mes sin registrar de una regla. */
export const firstPendingMonth = (rule: RecurringRule): MonthKey =>
  rule.generatedThrough && rule.generatedThrough >= rule.startMonth ? addMonths(rule.generatedThrough, 1) : rule.startMonth;

/** Meses pendientes de una regla activa hasta `lastMonth` (incluido). */
export function pendingOccurrences(rule: RecurringRule, today: ISODate, lastMonth: MonthKey, registered: ReadonlySet<string>): Occurrence[] {
  if (!rule.active) return [];
  const out: Occurrence[] = [];
  for (let k = firstPendingMonth(rule); k <= lastMonth; k = addMonths(k, 1)) {
    if (registered.has(occurrenceId(rule.id, k))) continue;
    const date = occurrenceDate(rule, k);
    out.push({ rule, month: k, date, daysUntil: daysBetween(today, date) });
  }
  return out;
}

const idsOf = (txs: readonly Transaction[]) => new Set(txs.filter((t) => t.recurringId).map((t) => t.id));
const currentMonthKey = (today: ISODate) => {
  const { year, month } = parseISODate(today);
  return monthKeyOf(year, month);
};

/** Próximos movimientos fijos (por fecha), del mes actual y del siguiente. */
export function upcomingOccurrences(rules: readonly RecurringRule[], txs: readonly Transaction[], today: ISODate, type: 'gasto' | 'ingreso' | 'all' = 'gasto'): Occurrence[] {
  const registered = idsOf(txs);
  const last = addMonths(currentMonthKey(today), 1);
  return rules
    .filter((r) => type === 'all' || r.type === type)
    .flatMap((r) => pendingOccurrences(r, today, last, registered))
    .sort((a, b) => a.date.localeCompare(b.date) || a.rule.description.localeCompare(b.rule.description));
}

export type MonthPlan = {
  /** Lo que queda del mes con lo registrado: ingresos − gastos − lo apartado a ahorro e inversión. */
  balance: Cents;
  /** Ingresos fijos previstos que aún no han llegado este mes. */
  expectedIncome: Cents;
  /** Dinero disponible: saldo del mes + ingresos fijos previstos. */
  available: Cents;
  /** Gastos fijos de este mes que aún no se han registrado. */
  pendingFixed: Cents;
  pendingCount: number;
  /** Margen: lo disponible después de cubrir los gastos fijos pendientes. */
  margin: Cents;
  /** Días que quedan del mes, hoy incluido. */
  daysLeft: number;
  /** Margen repartido entre los días que quedan (solo si es positivo). */
  perDay: Cents | null;
  /**
   * 'sin-datos': no hay ingresos registrados ni previstos este mes, así que no se puede saber
   * cuánto hay disponible (se muestra un aviso, no una cifra).
   * 'justo': los pagos pendientes superan lo disponible.
   */
  status: 'ok' | 'justo' | 'sin-datos';
};

export function monthPlan(txs: readonly Transaction[], rules: readonly RecurringRule[], profile: Profile, today: ISODate): MonthPlan {
  const { year, month, day } = parseISODate(today);
  const s = summarize(txs, profile, { year, month }, new Date(year, month, day));
  const registered = idsOf(txs);
  const k = monthKeyOf(year, month);
  let expectedIncome = 0;
  let pendingFixed = 0;
  let pendingCount = 0;
  for (const r of rules)
    for (const o of pendingOccurrences(r, today, k, registered)) {
      if (o.rule.type === 'ingreso') expectedIncome += o.rule.amount;
      else {
        pendingFixed += o.rule.amount;
        pendingCount++;
      }
    }
  const available = s.left + expectedIncome;
  const margin = available - pendingFixed;
  const daysLeft = daysInMonth(year, month) - day + 1;
  const noData = s.income === 0 && expectedIncome === 0;
  return {
    balance: s.left,
    expectedIncome,
    available,
    pendingFixed,
    pendingCount,
    margin,
    daysLeft,
    perDay: !noData && margin > 0 ? Math.floor(margin / daysLeft) : null,
    status: noData ? 'sin-datos' : margin < 0 ? 'justo' : 'ok',
  };
}

/**
 * Marca como pagado (o cobrado) ya el mes actual de una regla, antes de su fecha. Registra el
 * movimiento una sola vez, con la fecha de hoy y el id fijo del mes, y avanza la regla para
 * que no se vuelva a apuntar. Devuelve null si ese mes no está pendiente.
 */
export function confirmOccurrence(rule: RecurringRule, txs: readonly Transaction[], today: ISODate, now: ISODateTime): { transaction: Transaction; rule: RecurringRule } | null {
  const k = currentMonthKey(today);
  if (!rule.active || firstPendingMonth(rule) !== k) return null;
  if (idsOf(txs).has(occurrenceId(rule.id, k))) return null;
  return {
    transaction: { ...occurrenceTransaction(rule, k), date: today, createdAt: now },
    rule: { ...rule, generatedThrough: k },
  };
}

/** Se puede marcar como pagado: es del mes actual, está pendiente y es el primero de la regla. */
export const canConfirm = (o: Occurrence, today: ISODate): boolean => o.month === currentMonthKey(today) && firstPendingMonth(o.rule) === o.month;
