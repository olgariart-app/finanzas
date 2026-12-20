// Movimientos: añadir, editar y borrar. Valida siempre con las reglas de core.
import { createTransaction, isValid, validateTransaction, type TransactionInput, type ValidationErrors } from '../core/transactions';
import type { Transaction } from '../core/types';
import { db } from './db';
import { takeSnapshot } from './snapshots';

export type SaveResult = { ok: true; transaction: Transaction } | { ok: false; errors: ValidationErrors };

const newId = (): string => crypto.randomUUID();

export const allTransactions = (): Promise<Transaction[]> => db().transactions.toArray();

export async function addTransaction(input: TransactionInput, now = new Date()): Promise<SaveResult> {
  const errors = validateTransaction(input);
  if (!isValid(errors)) return { ok: false, errors };
  const t = createTransaction(input, newId(), now.toISOString());
  await db().transactions.add(t);
  return { ok: true, transaction: t };
}

export async function updateTransaction(id: string, input: TransactionInput): Promise<SaveResult> {
  const errors = validateTransaction(input);
  if (!isValid(errors)) return { ok: false, errors };
  return db().transaction('rw', db().transactions, async () => {
    const prev = await db().transactions.get(id);
    if (!prev) return { ok: false as const, errors: { type: 'El movimiento ya no existe' } };
    const next: Transaction = { ...createTransaction(input, id, prev.createdAt), ...(prev.isSample ? { isSample: true } : {}) };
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
