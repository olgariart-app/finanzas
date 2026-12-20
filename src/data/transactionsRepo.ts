// Movimientos: añadir, editar y borrar. Valida siempre con las reglas de core.
import { toISODate } from '../core/dates';
import { goalMovementsNet } from '../core/goals';
import { createTransaction, isValid, validateTransaction, type TransactionInput, type ValidationErrors } from '../core/transactions';
import type { Transaction } from '../core/types';
import { db } from './db';
import { takeSnapshot } from './snapshots';
import { getProfile } from './settingsRepo';

export type SaveResult = { ok: true; transaction: Transaction } | { ok: false; errors: ValidationErrors };

export const newId = (): string => crypto.randomUUID();

export const allTransactions = (): Promise<Transaction[]> => db().transactions.toArray();

const goalIds = async () => (await db().goals.toCollection().primaryKeys()) as string[];

/** Una retirada no puede dejar el objetivo por debajo de cero. `ignoreId`: el movimiento que se edita. */
async function withdrawProblem(input: TransactionInput, ignoreId?: string): Promise<ValidationErrors> {
  if (!input.goalId || input.type !== 'ingreso' || input.amount === null) return {};
  const goal = await db().goals.get(input.goalId);
  if (!goal) return {};
  const others = (await db().transactions.where('goalId').equals(input.goalId).toArray()).filter((t) => t.id !== ignoreId);
  return input.amount > goal.saved + goalMovementsNet(input.goalId, others) ? { amount: 'withdrawTooLarge' } : {};
}

/**
 * Añade un movimiento. Es la única forma de crear uno a mano: también la usan las aportaciones
 * y retiradas de los objetivos, así las dos vías siguen exactamente las mismas reglas.
 */
export async function addTransaction(input: TransactionInput, now = new Date()): Promise<SaveResult> {
  let errors = validateTransaction(input, (await getProfile()).customSubcategories, { today: toISODate(now), goalIds: await goalIds() });
  if (isValid(errors)) errors = await withdrawProblem(input);
  if (!isValid(errors)) return { ok: false, errors };
  // Sin descripción, una aportación o retirada lleva el nombre de su objetivo.
  if (input.goalId && !input.description.trim()) input = { ...input, description: (await db().goals.get(input.goalId))?.name ?? '' };
  const t = createTransaction(input, newId(), now.toISOString());
  await db().transactions.add(t);
  return { ok: true, transaction: t };
}

/** Edita un movimiento. `goalId` sin indicar (undefined) mantiene el que tenía. */
export async function updateTransaction(id: string, input: TransactionInput, now = new Date()): Promise<SaveResult> {
  const before = await db().transactions.get(id);
  const prevSub = before?.subcategory;
  if (input.goalId === undefined && before?.goalId) input = { ...input, goalId: before.goalId };
  const custom = { ...(await getProfile()).customSubcategories };
  // Se puede guardar con la subcategoría que ya tenía aunque se haya quitado de la lista.
  if (prevSub) custom[input.categoryId] = [...(custom[input.categoryId] ?? []), prevSub];
  let errors = validateTransaction(input, custom, { today: toISODate(now), goalIds: await goalIds() });
  if (isValid(errors)) errors = await withdrawProblem(input, id);
  if (!isValid(errors)) return { ok: false, errors };
  return db().transaction('rw', db().transactions, async () => {
    const prev = await db().transactions.get(id);
    if (!prev) return { ok: false as const, errors: { type: 'notFound' } };
    const next: Transaction = { ...createTransaction(input, id, prev.createdAt), ...(prev.isSample ? { isSample: true } : {}), ...(prev.recurringId ? { recurringId: prev.recurringId } : {}) };
    await db().transactions.put(next);
    return { ok: true as const, transaction: next };
  });
}

/** Borra un movimiento y lo devuelve para poder deshacerlo. */
export async function deleteTransaction(id: string): Promise<Transaction | undefined> {
  return db().transaction('rw', db().transactions, async () => {
    const t = await db().transactions.get(id);
    if (t) await db().transactions.delete(id);
    return t;
  });
}

/** Vuelve a guardar un movimiento borrado (botón «Deshacer»). */
export const restoreTransaction = (t: Transaction) => db().transactions.put(t);

/** Borra solo los datos de ejemplo. Los movimientos propios no se tocan. */
export async function deleteSampleTransactions(): Promise<number> {
  await takeSnapshot('antes-de-borrar');
  return db().transactions.filter((t) => t.isSample === true).delete();
}

/** Borra todos los movimientos. Antes guarda una instantánea para poder deshacerlo. */
export async function deleteAllTransactions(): Promise<void> {
  await takeSnapshot('antes-de-borrar');
  await db().transactions.clear();
}
