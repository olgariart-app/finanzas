import type { CategoryId, Transaction, TransactionType } from '../src/core/types';
let n = 0;
/** Movimiento de prueba con importe en euros. */
export function tx(date: string, type: TransactionType, categoryId: CategoryId, sub: string, euros: number, extra: Partial<Transaction> = {}): Transaction {
  return { id: `t${n++}`, date, type, categoryId, subcategory: sub, amount: Math.round(euros * 100), description: '', createdAt: `${date}T10:00:00.000Z`, ...extra };
}
