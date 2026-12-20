// Exportación a CSV (separado por punto y coma y con coma decimal, como el Excel en español).
import { categoryName } from './categories';
import type { Transaction } from './types';

const cell = (s: string) => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
const euros = (cents: number) => (cents / 100).toFixed(2).replace('.', ',');

export function transactionsToCsv(txs: readonly Transaction[]): string {
  const rows = [...txs].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  return ['fecha;tipo;categoria;subcategoria;descripcion;cantidad', ...rows.map((t) => [t.date, t.type, categoryName(t.categoryId), t.subcategory, t.description, euros(t.amount)].map(cell).join(';'))].join('\n');
}
