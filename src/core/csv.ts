// Exportación a CSV (separado por punto y coma). Los textos (cabecera, categorías, tipos) y
// el formato decimal los pone quien llama, según el idioma.
import type { Cents, SavingsGoal, Transaction } from './types';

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

export type GoalCsvLabels = { headers: string[]; status: (finished: boolean) => string; decimalSeparator: ',' | '.' };

/** Objetivos y su progreso (lo ahorrado ya incluye sus aportaciones). */
export function goalsToCsv(goals: readonly SavingsGoal[], l: GoalCsvLabels): string {
  const money = (c: Cents) => (c / 100).toFixed(2).replace('.', l.decimalSeparator);
  const pct = (g: SavingsGoal) => (g.target ? Math.round((g.saved / g.target) * 100) : 0);
  const rows = goals.map((g) => [g.name, money(g.saved), money(g.target), `${pct(g)} %`, g.targetDate ?? '', l.status(!!g.finishedAt), g.finishedAt ?? '']);
  return [l.headers.join(';'), ...rows.map((r) => r.map(cell).join(';'))].join('\n');
}
