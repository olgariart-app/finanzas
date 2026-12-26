// Ingresos y gastos fijos: crear, parar, confirmar u omitir cada mes.
// Desde la 0.11 nada se apunta solo: cada mes queda pendiente hasta confirmarlo.
import { changeRuleFrom, createRule, occurrenceMonthOf, occurrenceTransaction, resumeRule, stopRuleFrom, type RuleConfig } from '../core/recurring';
import { confirmOccurrence, skipOccurrence, unskipOccurrence, type ConfirmError } from '../core/monthPlan';
import { isValid, validateTransaction, type TransactionInput, type ValidationErrors } from '../core/transactions';
import { toISODate } from '../core/dates';
import type { Cents, ISODate, MonthKey, RecurringRule, Transaction } from '../core/types';
import { db } from './db';
import { getProfile } from './settingsRepo';
import { newId } from './transactionsRepo';

export type RecurringResult = { ok: true; rule: RecurringRule; registered: number } | { ok: false; errors: ValidationErrors };

/**
 * Crea un ingreso o gasto fijo. Si la fecha elegida ya ha llegado, ese primer mes es un
 * movimiento real (lo que se está apuntando) y se registra ya; los meses siguientes quedan
 * pendientes hasta confirmarlos. Si la fecha es futura, solo queda la previsión.
 */
export async function addRecurring(input: TransactionInput, now = new Date()): Promise<RecurringResult> {
  const errors = validateTransaction(input, (await getProfile()).categories);
  if (!isValid(errors)) return { ok: false, errors };
  const today = toISODate(now);
  const rule = createRule(input, newId(), now.toISOString());
  const first = input.date <= today ? [{ ...occurrenceTransaction(rule, rule.startMonth), date: input.date, createdAt: now.toISOString() }] : [];
  await db().transaction('rw', db().recurring, db().transactions, async () => {
    await db().recurring.add(rule);
    await db().transactions.bulkAdd(first);
  });
  return { ok: true, rule, registered: first.length };
}

/** Deja de repetir. Los movimientos ya registrados se mantienen. */
export async function stopRecurring(id: string): Promise<void> {
  await db().recurring.update(id, { active: false });
}

/** Vuelve a repetir sin fin (botón «Deshacer» o «Volver a repetir»). */
export async function resumeRecurring(id: string): Promise<void> {
  await db().transaction('rw', db().recurring, async () => {
    const r = await db().recurring.get(id);
    if (r) await db().recurring.put(resumeRule(r));
  });
}

/**
 * Deja de repetir desde un mes (incluido). Los meses anteriores siguen como estaban (pendientes
 * o confirmados) y los movimientos ya confirmados no cambian. Devuelve la regla de antes, para
 * poder deshacerlo.
 */
export async function stopRecurringFrom(id: string, from: MonthKey): Promise<RecurringRule | undefined> {
  return db().transaction('rw', db().recurring, async () => {
    const r = await db().recurring.get(id);
    if (r) await db().recurring.put(stopRuleFrom(r, from));
    return r;
  });
}

export type ConfirmResult = { ok: true; transaction: Transaction } | { ok: false; error: ConfirmError };

/**
 * Confirma un mes de un fijo: crea su movimiento real con la fecha y el importe indicados.
 * Se comprueba dentro de la transacción, así un segundo toque no lo duplica.
 */
export async function confirmRecurring(ruleId: string, month: MonthKey, input: { date: ISODate; amount: Cents | null }, now = new Date()): Promise<ConfirmResult> {
  return db().transaction('rw', db().recurring, db().transactions, async () => {
    const rule = await db().recurring.get(ruleId);
    if (!rule) return { ok: false as const, error: 'notPending' as const };
    const mine = await db().transactions.where('id').startsWith(`fijo:${rule.id}:`).toArray();
    const r = confirmOccurrence(rule, month, mine, input, toISODate(now), now.toISOString());
    if (!r.ok) return r;
    await db().transactions.add(r.transaction);
    return { ok: true as const, transaction: r.transaction };
  });
}

/** Deshace una confirmación: quita ese movimiento y el mes vuelve a quedar pendiente. */
export const undoConfirmRecurring = (transactionId: string) => db().transactions.delete(transactionId);

/** «Omitir este mes»: no se produjo; deja de estar pendiente. */
export async function skipRecurring(ruleId: string, month: MonthKey): Promise<void> {
  await db().transaction('rw', db().recurring, async () => {
    const r = await db().recurring.get(ruleId);
    if (r) await db().recurring.put(skipOccurrence(r, month));
  });
}

export async function unskipRecurring(ruleId: string, month: MonthKey): Promise<void> {
  await db().transaction('rw', db().recurring, async () => {
    const r = await db().recurring.get(ruleId);
    if (r) await db().recurring.put(unskipOccurrence(r, month));
  });
}


export type EditRuleResult = { ok: true; rule: RecurringRule; previous: RecurringRule } | { ok: false; errors: ValidationErrors };

/**
 * Cambia un fijo desde un mes (incluido): nombre, importe, categoría, subcategoría y día. Los
 * meses anteriores y los movimientos ya confirmados no cambian (decisión 38).
 */
export async function editRecurring(ruleId: string, from: MonthKey, cfg: RuleConfig): Promise<EditRuleResult> {
  const rule = await db().recurring.get(ruleId);
  if (!rule) return { ok: false, errors: { type: 'notFound' } };
  const errors = validateTransaction(
    { type: rule.type, categoryId: cfg.categoryId, subcategory: cfg.subcategory, amount: cfg.amount, date: '2000-01-01', description: cfg.description },
    (await getProfile()).categories,
    { keep: { categoryId: rule.categoryId, subcategory: rule.subcategory } },
  );
  if (!Number.isInteger(cfg.dayOfMonth) || cfg.dayOfMonth < 1 || cfg.dayOfMonth > 31) errors.date = 'invalidDate';
  if (!isValid(errors)) return { ok: false, errors };
  const next = changeRuleFrom(rule, from, { ...cfg, description: cfg.description.trim() });
  await db().recurring.put(next);
  return { ok: true, rule: next, previous: rule };
}

/** Vuelve a dejar una regla como estaba (deshacer una edición o un borrado). */
export const restoreRecurring = (rule: RecurringRule) => db().recurring.put(rule);

/**
 * Elimina un fijo: desaparece la regla y con ella sus meses pendientes y previstos. Los
 * movimientos ya confirmados se quedan (son historial real).
 */
export async function deleteRecurring(ruleId: string): Promise<RecurringRule | undefined> {
  return db().transaction('rw', db().recurring, async () => {
    const r = await db().recurring.get(ruleId);
    if (r) await db().recurring.delete(ruleId);
    return r;
  });
}

/**
 * «Volver a próximos pagos»: deshace la confirmación de un fijo. El movimiento deja de contar y
 * ese mes vuelve a estar pendiente (con su tick). Devuelve el movimiento para poder deshacerlo.
 */
export async function unconfirmRecurring(transactionId: string): Promise<Transaction | undefined> {
  return db().transaction('rw', db().transactions, db().recurring, async () => {
    const t = await db().transactions.get(transactionId);
    if (!t?.recurringId) return undefined;
    await db().transactions.delete(transactionId);
    const k = occurrenceMonthOf(transactionId);
    // Por si ese mes estaba marcado como omitido: vuelve a pendientes de verdad.
    const r = await db().recurring.get(t.recurringId);
    if (r && k) await db().recurring.put(unskipOccurrence(r, k));
    return t;
  });
}

/**
 * «Borrar» un fijo confirmado: se elimina y ese mes queda quitado de pendientes (no vuelve a
 * aparecer). Devuelve el movimiento y el mes para poder deshacerlo.
 */
export async function deleteConfirmedRecurring(transactionId: string): Promise<{ transaction: Transaction; month: MonthKey | null } | undefined> {
  return db().transaction('rw', db().transactions, db().recurring, async () => {
    const t = await db().transactions.get(transactionId);
    if (!t) return undefined;
    await db().transactions.delete(transactionId);
    const k = occurrenceMonthOf(transactionId);
    if (t.recurringId && k) {
      const r = await db().recurring.get(t.recurringId);
      if (r) await db().recurring.put(skipOccurrence(r, k));
    }
    return { transaction: t, month: k };
  });
}
