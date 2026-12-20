// Copias de la primera versión de la app (un solo archivo HTML, botón «Copiar copia»).
// Formato: { v: 1, profile: { name, income, goal, pct }, tx: [...], sample } con importes en euros.
import { toCents } from '../money';
import { normalizeProfile } from '../profile';
import type { AppData, CategoryId, Transaction } from '../types';

type LegacyTx = { id: string | number; date: string; type: string; cat: string; sub: string; amount: number; desc?: string; sample?: number | boolean; ts?: number };
export type LegacyBackup = { v: 1; profile?: { name?: string; income?: number; goal?: number; pct?: Record<string, number> }; tx: LegacyTx[]; sample?: boolean };

export function isLegacyBackup(raw: unknown): raw is LegacyBackup {
  const r = raw as LegacyBackup;
  return !!r && typeof r === 'object' && r.v === 1 && Array.isArray(r.tx);
}

export function fromLegacyBackup(raw: LegacyBackup): AppData {
  const p = raw.profile ?? {};
  const transactions: Transaction[] = raw.tx.map((t) => ({
    id: `v1-${String(t.id)}`,
    date: String(t.date),
    type: t.type === 'ingreso' ? 'ingreso' : 'gasto',
    categoryId: String(t.cat) as CategoryId,
    subcategory: String(t.sub ?? ''),
    amount: toCents(Number(t.amount)),
    description: String(t.desc ?? ''),
    createdAt: typeof t.ts === 'number' ? new Date(t.ts).toISOString() : `${String(t.date)}T12:00:00.000Z`,
    ...(t.sample ? { isSample: true } : {}),
  }));
  return {
    transactions,
    recurring: [],
    goals: [],
    profile: normalizeProfile({
      name: p.name ?? '',
      monthlyIncome: typeof p.income === 'number' ? toCents(p.income) : undefined,
      annualSavingsGoal: typeof p.goal === 'number' ? toCents(p.goal) : undefined,
      allocation: p.pct as AppData['profile']['allocation'] | undefined,
    }),
  };
}
