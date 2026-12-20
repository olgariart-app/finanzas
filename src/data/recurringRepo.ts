// Ingresos y gastos fijos: crear, parar y registrar los meses que falten.
import { catchUp, createRule } from '../core/recurring';
import { isValid, validateTransaction, type TransactionInput, type ValidationErrors } from '../core/transactions';
import { toISODate } from '../core/dates';
import { confirmOccurrence } from '../core/monthPlan';
import type { RecurringRule, Transaction } from '../core/types';
import { db } from './db';
import { getProfile } from './settingsRepo';
import { newId } from './transactionsRepo';

/**
 * Registra los movimientos de todas las reglas activas hasta hoy. Se llama al abrir la app y
 * al volver a ella. Cada mes tiene un id fijo y la regla guarda el último mes registrado: nunca
 * se duplica un mes ni vuelve un movimiento que se haya borrado.
 */
export async function catchUpRecurring(now = new Date()): Promise<number> {
  const today = toISODate(now);
  return db().transaction('rw', db().recurring, db().transactions, async () => {
    let added = 0;
    for (const rule of await db().recurring.toArray()) {
      const r = catchUp(rule, today);
      if (!r.transactions.length) continue;
      const existing = new Set((await db().transactions.bulkGet(r.transactions.map((t) => t.id))).filter(Boolean).map((t) => t!.id));
      const fresh = r.transactions.filter((t) => !existing.has(t.id));
      await db().transactions.bulkAdd(fresh);
      await db().recurring.put(r.rule);
      added += fresh.length;
    }
    return added;
  });
}

export type RecurringResult = { ok: true; rule: RecurringRule; registered: number } | { ok: false; errors: ValidationErrors };

/** Crea un ingreso o gasto fijo y registra ya los meses que correspondan hasta hoy. */
export async function addRecurring(input: TransactionInput, now = new Date()): Promise<RecurringResult> {
  const errors = validateTransaction(input, (await getProfile()).customSubcategories);
  if (!isValid(errors)) return { ok: false, errors };
  const r = catchUp(createRule(input, newId(), now.toISOString()), toISODate(now));
  await db().transaction('rw', db().recurring, db().transactions, async () => {
    await db().recurring.add(r.rule);
    await db().transactions.bulkAdd(r.transactions);
  });
  return { ok: true, rule: r.rule, registered: r.transactions.length };
}

/** Deja de repetir. Los movimientos ya registrados se mantienen. */
export async function stopRecurring(id: string): Promise<void> {
  await db().recurring.update(id, { active: false });
}

/** Vuelve a activar una regla parada (botón «Deshacer»). */
export async function resumeRecurring(id: string, now = new Date()): Promise<void> {
  await db().recurring.update(id, { active: true });
  await catchUpRecurring(now);
}

export type ConfirmResult = { ok: true; transaction: Transaction; previous: RecurringRule } | { ok: false };

/**
 * Marca como pagado (o cobrado) ya el mes actual de un fijo. Registra el movimiento una sola
 * vez (id fijo del mes) y avanza la regla en la misma transacción: aunque se pulse dos veces o
 * se vuelva a abrir la app, no se duplica.
 */
export async function confirmRecurring(ruleId: string, now = new Date()): Promise<ConfirmResult> {
  return db().transaction('rw', db().recurring, db().transactions, async () => {
    const rule = await db().recurring.get(ruleId);
    if (!rule) return { ok: false as const };
    const today = toISODate(now);
    const mine = await db().transactions.where('id').startsWith(`fijo:${rule.id}:`).toArray();
    const r = confirmOccurrence(rule, mine, today, now.toISOString());
    if (!r) return { ok: false as const };
    await db().transactions.add(r.transaction);
    await db().recurring.put(r.rule);
    return { ok: true as const, transaction: r.transaction, previous: rule };
  });
}

/** Deshace «Marcar como pagado»: quita ese movimiento y deja la regla como estaba. */
export async function undoConfirmRecurring(transactionId: string, previous: RecurringRule): Promise<void> {
  await db().transaction('rw', db().recurring, db().transactions, async () => {
    await db().transactions.delete(transactionId);
    const cur = await db().recurring.get(previous.id);
    if (cur) await db().recurring.put({ ...cur, generatedThrough: previous.generatedThrough });
  });
}
