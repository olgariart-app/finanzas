// Combinar una copia con los datos actuales (en lugar de sustituirlos). Lógica pura.
// Solo se añade lo que no existe (mismo id = mismo registro): nada se duplica ni se pisa.
// Del perfil se conserva el actual y solo se añaden las categorías y subcategorías que traen
// los registros nuevos, para que ninguno se quede sin la suya.
import type { AppData } from '../types';
import { normalizeData } from './format';

export type MergeCounts = { transactions: number; recurring: number; goals: number };

export function mergeData(current: AppData, incoming: AppData): { data: AppData; added: MergeCounts } {
  const has = <T extends { id: string }>(list: readonly T[]) => new Set(list.map((x) => x.id));
  const txIds = has(current.transactions);
  const ruleIds = has(current.recurring);
  const goalIds = has(current.goals);
  const transactions = incoming.transactions.filter((t) => !txIds.has(t.id));
  const recurring = incoming.recurring.filter((r) => !ruleIds.has(r.id));
  const goals = incoming.goals.filter((g) => !goalIds.has(g.id));
  const profile = structuredClone(current.profile);
  for (const c of incoming.profile.categories) {
    const mine = profile.categories.find((x) => x.id === c.id);
    if (!mine) {
      profile.categories.push(structuredClone(c));
      if (c.kind === 'gasto') profile.allocation[c.id] = 0;
    } else for (const s of c.subcategories) if (!mine.subcategories.some((x) => x.key === s.key)) mine.subcategories.push({ ...s });
  }
  const data = normalizeData({
    profile,
    transactions: [...current.transactions, ...transactions],
    recurring: [...current.recurring, ...recurring],
    goals: [...current.goals, ...goals],
  });
  return { data, added: { transactions: transactions.length, recurring: recurring.length, goals: goals.length } };
}
