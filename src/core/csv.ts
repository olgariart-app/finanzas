// Exportación a CSV (separado por punto y coma). Los textos (cabecera, categorías, tipos) y
// el formato decimal los pone quien llama, según el idioma.
import type { Transaction } from './types';

export type CsvLabels = {
  headers: [string, string, string, string, string, string];
  type: (t: Transaction['type']) => string;
  category: (id: Transaction['categoryId']) => string;
  subcategory: (name: string) => string;
  decimalSeparator: ',' | '.';
};

const cell = (s: string) => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

export function transactionsToCsv(txs: readonly Transaction[], l: CsvLabels): string {
  const amount = (cents: number) => (cents / 100).toFixed(2).replace('.', l.decimalSeparator);
  const rows = [...txs].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  return [l.headers.join(';'), ...rows.map((t) => [t.date, l.type(t.type), l.category(t.categoryId), l.subcategory(t.subcategory), t.description, amount(t.amount)].map(cell).join(';'))].join('\n');
}
