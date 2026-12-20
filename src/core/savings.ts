// Ahorro global: ahorros iniciales (escritos en Perfil), lo ahorrado desde entonces en la app y
// el total. Lógica pura.
//
// - Ahorros iniciales: lo que ya se tenía al empezar a usar la app. No es un ingreso.
// - Ahorrado desde el inicio: todo lo apartado en la app a Ahorro e Inversión (incluidas las
//   aportaciones a objetivos) menos lo retirado de los ahorros (ingresos «Ahorros»).
// - Total = iniciales + desde el inicio. Cada movimiento cuenta una vez.
// - En objetivos: lo ahorrado de cada objetivo (que ya incluye sus aportaciones). Es una parte
//   del total, no se suma a él.
import { GOAL_WITHDRAWAL, isSavingCategory } from './categories';
import { withContributions } from './goals';
import type { Cents, Profile, SavingsGoal, Transaction } from './types';

export type SavingsSummary = {
  initial: Cents | null;
  sinceStart: Cents;
  total: Cents;
  inGoals: Cents;
  /** Total que no está en ningún objetivo (0 si los objetivos suman más). */
  free: Cents;
  /** Los objetivos suman más que el total (faltan los ahorros iniciales o están desactualizados). */
  overAssigned: boolean;
};

export function savedSinceStart(txs: readonly Transaction[]): Cents {
  let s = 0;
  for (const t of txs) {
    if (t.type === 'gasto' && isSavingCategory(t.categoryId)) s += t.amount;
    else if (t.type === 'ingreso' && t.categoryId === GOAL_WITHDRAWAL.categoryId && t.subcategory === GOAL_WITHDRAWAL.subcategory) s -= t.amount;
  }
  return s;
}

export function savingsSummary(profile: Profile, txs: readonly Transaction[], goals: readonly SavingsGoal[]): SavingsSummary {
  const sinceStart = savedSinceStart(txs);
  const total = (profile.savingsBalance ?? 0) + sinceStart;
  const inGoals = withContributions(goals, txs).reduce((s, g) => s + g.saved, 0);
  return { initial: profile.savingsBalance, sinceStart, total, inGoals, free: Math.max(0, total - inGoals), overAssigned: inGoals > Math.max(0, total) };
}
