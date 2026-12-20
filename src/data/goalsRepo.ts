// Objetivos de ahorro: crear, editar, aportar, retirar y borrar.
// Las aportaciones y retiradas son movimientos normales con el id del objetivo (decisión 32):
// la misma operación que «Gasto › Ahorro › Objetivo» desde el botón +.
import { GOAL_CONTRIBUTION, GOAL_WITHDRAWAL } from '../core/categories';
import { createGoal, validateGoal, type GoalErrors, type GoalInput } from '../core/goals';
import type { Cents, ISODate, SavingsGoal } from '../core/types';
import { db } from './db';
import { addTransaction, newId, type SaveResult } from './transactionsRepo';

export type GoalResult = { ok: true; goal: SavingsGoal } | { ok: false; errors: GoalErrors };

const valid = (e: GoalErrors) => Object.keys(e).length === 0;

export async function addGoal(input: GoalInput, now = new Date()): Promise<GoalResult> {
  const errors = validateGoal(input);
  if (!valid(errors)) return { ok: false, errors };
  const goal = createGoal(input, newId(), now.toISOString());
  await db().goals.add(goal);
  return { ok: true, goal };
}

/** Edita un objetivo. `saved` es lo que ya tenía aparte de sus aportaciones. */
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

export type ContributionResult = SaveResult;

/**
 * Aporta (gasto en Ahorro › Objetivo) o retira (ingreso › Ahorros) dinero de un objetivo
 * creando un único movimiento vinculado. Deshacer = borrar ese movimiento.
 */
export async function contributeToGoal(goalId: string, input: { mode: 'add' | 'withdraw'; amount: Cents | null; date: ISODate }, now = new Date()): Promise<ContributionResult> {
  const goal = await db().goals.get(goalId);
  const kind = input.mode === 'add' ? GOAL_CONTRIBUTION : GOAL_WITHDRAWAL;
  return addTransaction(
    { type: input.mode === 'add' ? 'gasto' : 'ingreso', categoryId: kind.categoryId, subcategory: kind.subcategory, amount: input.amount, date: input.date, description: goal?.name ?? '', goalId },
    now,
  );
}

export type RemovedGoal = { goal: SavingsGoal; linked: string[] };

/**
 * Borra un objetivo. Sus aportaciones siguen siendo dinero apartado a ahorro: los movimientos se
 * mantienen y solo se desvinculan. Devuelve lo necesario para deshacerlo.
 */
export async function deleteGoal(id: string): Promise<RemovedGoal | undefined> {
  return db().transaction('rw', db().goals, db().transactions, async () => {
    const goal = await db().goals.get(id);
    if (!goal) return undefined;
    const linked = await db().transactions.filter((t) => t.goalId === id).toArray();
    for (const t of linked) {
      const { goalId: _drop, ...rest } = t;
      await db().transactions.put(rest);
    }
    await db().goals.delete(id);
    return { goal, linked: linked.map((t) => t.id) };
  });
}

/** Vuelve a guardar un objetivo borrado y a vincular sus movimientos (botón «Deshacer»). */
export async function restoreGoal(r: RemovedGoal): Promise<void> {
  await db().transaction('rw', db().goals, db().transactions, async () => {
    await db().goals.put(r.goal);
    for (const id of r.linked) await db().transactions.update(id, { goalId: r.goal.id });
  });
}
