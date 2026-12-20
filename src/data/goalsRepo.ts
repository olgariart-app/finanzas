// Objetivos de ahorro: crear, editar, aportar y borrar. No tocan los movimientos.
import { applyContribution, createGoal, validateGoal, type GoalErrors, type GoalInput } from '../core/goals';
import type { Cents, SavingsGoal } from '../core/types';
import { db } from './db';
import { newId } from './transactionsRepo';

export type GoalResult = { ok: true; goal: SavingsGoal } | { ok: false; errors: GoalErrors };

const valid = (e: GoalErrors) => Object.keys(e).length === 0;

export async function addGoal(input: GoalInput, now = new Date()): Promise<GoalResult> {
  const errors = validateGoal(input);
  if (!valid(errors)) return { ok: false, errors };
  const goal = createGoal(input, newId(), now.toISOString());
  await db().goals.add(goal);
  return { ok: true, goal };
}

export async function updateGoal(id: string, input: GoalInput, now = new Date()): Promise<GoalResult> {
  const errors = validateGoal(input);
  if (!valid(errors)) return { ok: false, errors };
  return db().transaction('rw', db().goals, async () => {
    const prev = await db().goals.get(id);
    if (!prev) return { ok: false as const, errors: { name: 'goalNameRequired' as const } };
    const goal: SavingsGoal = { ...createGoal(input, id, prev.createdAt), updatedAt: now.toISOString() };
    await db().goals.put(goal);
    return { ok: true as const, goal };
  });
}

/** Suma (o resta, con importe negativo) a lo ahorrado. Devuelve el objetivo antes del cambio para poder deshacerlo. */
export async function contributeToGoal(id: string, amount: Cents, now = new Date()): Promise<SavingsGoal | undefined> {
  return db().transaction('rw', db().goals, async () => {
    const prev = await db().goals.get(id);
    if (prev) await db().goals.put(applyContribution(prev, amount, now.toISOString()));
    return prev;
  });
}

/** Borra un objetivo y lo devuelve para poder deshacerlo. */
export async function deleteGoal(id: string): Promise<SavingsGoal | undefined> {
  return db().transaction('rw', db().goals, async () => {
    const g = await db().goals.get(id);
    if (g) await db().goals.delete(id);
    return g;
  });
}

/** Vuelve a guardar un objetivo tal como estaba (botón «Deshacer»). */
export const restoreGoal = (g: SavingsGoal) => db().goals.put(g);
