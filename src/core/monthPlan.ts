// Fijos pendientes, confirmación y dinero libre hasta final de mes. Lógica pura.
//
// Un fijo es una previsión. Cada mes de una regla («ocurrencia») está:
// - hecho: hay un movimiento con su id fijo (`fijo:<regla>:<mes>`), se apuntó solo antes de la
//   0.11 (mes ≤ generatedThrough) o se omitió (skipped);
// - pendiente: en otro caso, desde el mes de inicio de la regla.
// Las pendientes no cuentan en ningún total: solo el movimiento real, al confirmarlas.
// Nada se guarda calculado: todo se deriva de los movimientos y las reglas.
import { addMonths, configAt, monthKeyOf, occurrenceDate, occurrenceId, occurrenceTransaction, repeatsIn, type RuleConfig } from './recurring';
import { daysBetweenISO, financialMonthOf, isValidISODate, parseISODate, periodRange } from './dates';
import { MAX_AMOUNT } from './transactions';
import { summarize } from './stats';
import type { Cents, ISODate, ISODateTime, MonthKey, Profile, RecurringRule, Transaction } from './types';

export type Occurrence = {
  rule: RecurringRule;
  month: MonthKey;
  date: ISODate;
  /** Días hasta la fecha prevista (0 = hoy; negativo = ya pasó y sigue sin confirmar). */
  daysUntil: number;
  /** Configuración de ese mes (importe, nombre, categoría…), que puede haber cambiado. */
  config: RuleConfig;
};

const dayNumber = (d: ISODate) => {
  const { year, month, day } = parseISODate(d);
  return Math.round(Date.UTC(year, month, day) / 86_400_000);
};
export const daysBetween = (from: ISODate, to: ISODate) => dayNumber(to) - dayNumber(from);

export const monthOf = (d: ISODate): MonthKey => {
  const { year, month } = parseISODate(d);
  return monthKeyOf(year, month);
};

/** Ids de los movimientos creados por fijos. */
export const registeredIds = (txs: readonly Transaction[]) => new Set(txs.filter((t) => t.recurringId).map((t) => t.id));

/** Primer mes que puede estar pendiente: después de lo que se apuntaba solo hasta la 0.10. */
const firstOpenMonth = (rule: RecurringRule): MonthKey =>
  rule.generatedThrough && rule.generatedThrough >= rule.startMonth ? addMonths(rule.generatedThrough, 1) : rule.startMonth;

export function isPending(rule: RecurringRule, k: MonthKey, registered: ReadonlySet<string>): boolean {
  return repeatsIn(rule, k) && k >= firstOpenMonth(rule) && !registered.has(occurrenceId(rule.id, k)) && !(rule.skipped ?? []).includes(k);
}

/** Meses pendientes de una regla hasta `lastMonth` (incluido). */
export function pendingOccurrences(rule: RecurringRule, today: ISODate, lastMonth: MonthKey, registered: ReadonlySet<string>): Occurrence[] {
  if (!rule.active) return [];
  const out: Occurrence[] = [];
  if (rule.stopFrom && rule.stopFrom <= lastMonth) lastMonth = addMonths(rule.stopFrom, -1);
  for (let k = firstOpenMonth(rule); k <= lastMonth; k = addMonths(k, 1)) {
    if (!isPending(rule, k, registered)) continue;
    const date = occurrenceDate(rule, k);
    out.push({ rule, month: k, date, daysUntil: daysBetween(today, date), config: configAt(rule, k) });
  }
  return out;
}

const byDate = (a: Occurrence, b: Occurrence) => a.date.localeCompare(b.date) || a.config.description.localeCompare(b.config.description);

/** Pendientes por fecha: las atrasadas primero, después las de este mes y las del siguiente. */
export function upcomingOccurrences(rules: readonly RecurringRule[], txs: readonly Transaction[], today: ISODate, type: 'gasto' | 'ingreso' | 'all' = 'all'): Occurrence[] {
  const registered = registeredIds(txs);
  const last = addMonths(monthOf(today), 1);
  return rules
    .filter((r) => type === 'all' || r.type === type)
    .flatMap((r) => pendingOccurrences(r, today, last, registered))
    .sort(byDate);
}

/** Su fecha ya ha llegado (hoy o antes) y sigue sin confirmar. */
export const isDue = (o: Pick<Occurrence, 'daysUntil'>): boolean => o.daysUntil <= 0;

/**
 * «Próximos pagos» de Inicio (decisión 51): todos los fijos del mes en curso (pendientes) y,
 * aparte, los arrastrados de meses anteriores sin confirmar. Los del mes siguiente no.
 */
export function homeOccurrences(rules: readonly RecurringRule[], txs: readonly Transaction[], today: ISODate, startDay: number): { carried: Occurrence[]; current: Occurrence[] } {
  const { from, to } = periodRange(currentPeriod(today, startDay), startDay);
  // Cubre hasta el mes siguiente: basta aunque el mes financiero termine en él.
  const all = upcomingOccurrences(rules, txs, today);
  return { carried: all.filter((o) => o.date < from), current: all.filter((o) => o.date >= from && o.date < to) };
}

/** Arrastrado: de un mes anterior al periodo en curso y aún sin confirmar. */
export const isCarried = (o: Pick<Occurrence, 'date'>, today: ISODate, startDay: number): boolean => o.date < periodRange(currentPeriod(today, startDay), startDay).from;

/** Pendientes cuya fecha ya ha llegado: las que hay que confirmar (u omitir). */
export const dueOccurrences = (rules: readonly RecurringRule[], txs: readonly Transaction[], today: ISODate): Occurrence[] =>
  upcomingOccurrences(rules, txs, today).filter(isDue);

export type MonthPlan = {
  /** Lo que queda del mes con lo registrado: ingresos − gastos − lo apartado a ahorro e inversión. */
  balance: Cents;
  /** Ingresos fijos de este mes aún sin confirmar. */
  expectedIncome: Cents;
  /** Dinero disponible: saldo del mes + ingresos fijos previstos. */
  available: Cents;
  /** Gastos fijos de este mes aún sin confirmar. */
  pendingFixed: Cents;
  pendingCount: number;
  /** Gastos fijos de meses anteriores aún sin pagar (arrastrados): también restan del margen. */
  overdueFixed: Cents;
  /** Ingresos fijos de meses anteriores aún sin cobrar: no suman hasta que se cobren. */
  overdueIncome: Cents;
  /** Margen: lo disponible después de cubrir los gastos fijos pendientes. */
  margin: Cents;
  /** Días que quedan del mes, hoy incluido. */
  daysLeft: number;
  perDay: Cents | null;
  /** 'sin-datos': sin ingresos registrados ni previstos (no se da cifra). 'justo': margen negativo. */
  status: 'ok' | 'justo' | 'sin-datos';
};

/** Mes financiero en curso (según el día de inicio del perfil). */
export const currentPeriod = (today: ISODate, startDay: number) => financialMonthOf(today, startDay);

export function monthPlan(txs: readonly Transaction[], rules: readonly RecurringRule[], profile: Profile, today: ISODate): MonthPlan {
  const { year, month } = currentPeriod(today, profile.monthStartDay);
  const { from, to } = periodRange({ year, month }, profile.monthStartDay);
  const t = parseISODate(today);
  const s = summarize(txs, profile, { year, month }, new Date(t.year, t.month, t.day));
  const registered = registeredIds(txs);
  const lastMonth = monthOf(to); // los fijos del periodo pueden caer en el mes siguiente si no empieza el día 1
  let expectedIncome = 0;
  let pendingFixed = 0;
  let pendingCount = 0;
  let overdueFixed = 0;
  let overdueIncome = 0;
  for (const r of rules)
    for (const o of pendingOccurrences(r, today, lastMonth, registered)) {
      if (o.date < from) {
        // Arrastrados (decisión 51): los gastos restan; los ingresos solo se informan.
        if (o.rule.type === 'ingreso') overdueIncome += o.config.amount;
        else overdueFixed += o.config.amount;
        continue;
      }
      if (o.date >= to) continue; // los del periodo siguiente, no
      if (o.rule.type === 'ingreso') expectedIncome += o.config.amount;
      else {
        pendingFixed += o.config.amount;
        pendingCount++;
      }
    }
  const available = s.left + expectedIncome;
  const margin = available - pendingFixed - overdueFixed;
  const daysLeft = daysBetweenISO(today, to);
  const noData = s.income === 0 && expectedIncome === 0;
  return {
    balance: s.left,
    expectedIncome,
    available,
    pendingFixed,
    pendingCount,
    overdueFixed,
    overdueIncome,
    margin,
    daysLeft,
    perDay: !noData && margin > 0 ? Math.floor(margin / daysLeft) : null,
    status: noData ? 'sin-datos' : margin < 0 ? 'justo' : 'ok',
  };
}

/**
 * Se puede confirmar cualquier pendiente de «Próximos pagos» (hasta el mes siguiente): si se paga
 * o se cobra antes de la fecha prevista, el movimiento queda con la fecha de hoy.
 */
export const canConfirm = (o: Occurrence, today: ISODate): boolean => o.month <= addMonths(monthOf(today), 1);

/** Fecha que se propone al confirmar: la prevista, o hoy si aún no ha llegado. */
export const suggestedDate = (o: Pick<Occurrence, 'date'>, today: ISODate): ISODate => (o.date <= today ? o.date : today);

export type ConfirmError = 'notPending' | 'futureMonth' | 'invalidDate' | 'futureDate' | 'amountRequired' | 'amountTooLarge';

/**
 * Confirma un mes de un fijo: crea el movimiento real con la fecha y el importe indicados (por
 * defecto, los previstos). El id fijo del mes impide confirmarlo dos veces.
 */
export function confirmOccurrence(
  rule: RecurringRule,
  k: MonthKey,
  txs: readonly Transaction[],
  input: { date: ISODate; amount: Cents | null },
  today: ISODate,
  now: ISODateTime,
): { ok: true; transaction: Transaction } | { ok: false; error: ConfirmError } {
  if (!isPending(rule, k, registeredIds(txs))) return { ok: false, error: 'notPending' };
  if (k > addMonths(monthOf(today), 1)) return { ok: false, error: 'futureMonth' };
  if (!isValidISODate(input.date)) return { ok: false, error: 'invalidDate' };
  if (input.date > today) return { ok: false, error: 'futureDate' };
  if (input.amount === null || !Number.isInteger(input.amount) || input.amount <= 0) return { ok: false, error: 'amountRequired' };
  if (input.amount > MAX_AMOUNT) return { ok: false, error: 'amountTooLarge' };
  const tx: Transaction = { ...occurrenceTransaction(rule, k), date: input.date, amount: input.amount, createdAt: now };
  // Arrastrado de un mes anterior: cuenta en su mes (su fecha) y queda marcado como tardío.
  if (monthOf(today) > k) tx.confirmedLate = today;
  return { ok: true, transaction: tx };
}

/** «Omitir este mes»: ese mes no se produjo y deja de estar pendiente. */
export const skipOccurrence = (rule: RecurringRule, k: MonthKey): RecurringRule => ({ ...rule, skipped: [...new Set([...(rule.skipped ?? []), k])].sort() });
export const unskipOccurrence = (rule: RecurringRule, k: MonthKey): RecurringRule => ({ ...rule, skipped: (rule.skipped ?? []).filter((x) => x !== k) });
