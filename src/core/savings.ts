// Ahorro global (0.12, decisión 37). Lógica pura.
//
// - Ahorros iniciales: lo que ya se tenía al empezar a usar la app (Perfil). No es un ingreso.
// - Ahorro neto desde el inicio = todos los ingresos − todos los gastos registrados, incluidas
//   las aportaciones a objetivos (son gasto del mes en que se hacen). Es la misma fórmula que el
//   ahorro neto de cada mes en Inicio, sumada para todo el historial.
// - Total = iniciales + neto desde el inicio. Cada movimiento cuenta una vez.
// - En objetivos: lo reunido en los objetivos activos, que se muestra aparte (no se suma al total).
import { withContributions } from './goals';
import type { Cents, Profile, SavingsGoal, Transaction } from './types';

export type SavingsSummary = {
  initial: Cents | null;
  sinceStart: Cents;
  total: Cents;
  inGoals: Cents;
};

/** Ingresos − gastos de todo el historial (aportaciones a objetivos incluidas como gasto). */
export function savedSinceStart(txs: readonly Transaction[]): Cents {
  let s = 0;
  for (const t of txs) s += t.type === 'ingreso' ? t.amount : -t.amount;
  return s;
}

export function savingsSummary(profile: Profile, txs: readonly Transaction[], goals: readonly SavingsGoal[]): SavingsSummary {
  const sinceStart = savedSinceStart(txs);
  const inGoals = withContributions(goals.filter((g) => !g.finishedAt), txs).reduce((s, g) => s + g.saved, 0);
  return { initial: profile.savingsBalance, sinceStart, total: (profile.savingsBalance ?? 0) + sinceStart, inGoals };
}
