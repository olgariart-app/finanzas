// Objetivos de ahorro: validación y progreso. Lógica pura.
import { isValidISODate, parseISODate } from './dates';
import { ratio } from './money';
import type { Cents, GoalIcon, ISODate, ISODateTime, SavingsGoal, Transaction } from './types';

export const GOAL_ICONS: readonly GoalIcon[] = ['piggy-bank', 'plane', 'house', 'car', 'graduation-cap', 'heart-pulse', 'gift', 'laptop', 'umbrella', 'sparkles'];
export const MAX_GOAL_NAME = 40;
export const MAX_GOAL_AMOUNT: Cents = 1_000_000_000; // 10 millones de euros

export type GoalInput = { name: string; icon: GoalIcon; target: Cents | null; saved: Cents | null; targetDate: ISODate | null };
export type GoalErrorCode = 'goalNameRequired' | 'goalNameTooLong' | 'targetRequired' | 'amountTooLarge' | 'savedInvalid' | 'invalidDate' | 'iconInvalid';
export type GoalErrors = Partial<Record<keyof GoalInput, GoalErrorCode>>;

export function validateGoal(g: GoalInput): GoalErrors {
  const e: GoalErrors = {};
  const name = g.name.trim();
  if (!name) e.name = 'goalNameRequired';
  else if (name.length > MAX_GOAL_NAME) e.name = 'goalNameTooLong';
  if (!GOAL_ICONS.includes(g.icon)) e.icon = 'iconInvalid';
  if (g.target === null || !Number.isInteger(g.target) || g.target <= 0) e.target = 'targetRequired';
  else if (g.target > MAX_GOAL_AMOUNT) e.target = 'amountTooLarge';
  if (g.saved === null || !Number.isInteger(g.saved) || g.saved < 0) e.saved = 'savedInvalid';
  else if (g.saved > MAX_GOAL_AMOUNT) e.saved = 'amountTooLarge';
  if (g.targetDate !== null && !isValidISODate(g.targetDate)) e.targetDate = 'invalidDate';
  return e;
}

export function createGoal(g: GoalInput, id: string, now: ISODateTime): SavingsGoal {
  return { id, name: g.name.trim(), icon: g.icon, target: g.target ?? 0, saved: g.saved ?? 0, targetDate: g.targetDate, createdAt: now, updatedAt: now };
}

export type GoalProgress = {
  /** saved / target, sin pasar de 1. */
  progress: number;
  remaining: Cents;
  reached: boolean;
  /** Meses que quedan hasta la fecha (incluido el actual); null sin fecha. */
  monthsLeft: number | null;
  /** Cuánto habría que ahorrar al mes para llegar a tiempo; null sin fecha o ya conseguido. */
  perMonth: Cents | null;
  /** La fecha ya pasó y no se ha llegado. */
  overdue: boolean;
};

export function goalProgress(g: SavingsGoal, today: ISODate): GoalProgress {
  const remaining = Math.max(0, g.target - g.saved);
  const reached = g.saved >= g.target;
  let monthsLeft: number | null = null;
  let overdue = false;
  if (g.targetDate) {
    const a = parseISODate(today);
    const b = parseISODate(g.targetDate);
    monthsLeft = Math.max(0, (b.year - a.year) * 12 + (b.month - a.month) + 1);
    overdue = !reached && g.targetDate < today;
  }
  return {
    progress: Math.min(1, ratio(g.saved, g.target)),
    remaining,
    reached,
    monthsLeft,
    perMonth: !reached && monthsLeft ? Math.ceil(remaining / monthsLeft) : null,
    overdue,
  };
}

/** Suma (o resta) una aportación a lo ahorrado, sin bajar de cero. */
export const applyContribution = (g: SavingsGoal, amount: Cents, now: ISODateTime): SavingsGoal => ({
  ...g,
  saved: Math.min(MAX_GOAL_AMOUNT, Math.max(0, g.saved + amount)),
  updatedAt: now,
});

/** Primero los que están en curso (los de fecha más cercana antes), después los conseguidos. */
export const sortGoals = (goals: readonly SavingsGoal[]): SavingsGoal[] =>
  [...goals].sort((a, b) => Number(a.saved >= a.target) - Number(b.saved >= b.target) || (a.targetDate ?? '9999').localeCompare(b.targetDate ?? '9999') || a.createdAt.localeCompare(b.createdAt));

/** Comprueba un objetivo de una copia. Devuelve el motivo si no es válido. */
export function goalProblem(g: SavingsGoal): string | null {
  if (!g || typeof g !== 'object' || typeof g.id !== 'string' || !g.id) return 'objetivo sin identificador';
  const e = validateGoal({ name: String(g.name ?? ''), icon: g.icon, target: g.target, saved: g.saved, targetDate: g.targetDate ?? null });
  return Object.keys(e).length ? `objetivo no válido (${Object.values(e).join(', ')})` : null;
}

/** Progreso de la meta anual: lo ahorrado en el año (ingresos − gastos) frente a la meta. */
export function annualGoalProgress(saved: Cents, goal: Cents): { progress: number; remaining: Cents; reached: boolean } {
  return { progress: Math.max(0, Math.min(1, ratio(saved, goal))), remaining: Math.max(0, goal - saved), reached: goal > 0 && saved >= goal };
}

/**
 * Ritmo de un objetivo con fecha: compara lo ahorrado con lo que tocaría tener hoy si se
 * ahorrase a ritmo constante desde que se creó hasta la fecha límite.
 * - 'conseguido': ya se llegó a la cantidad.
 * - 'en-linea': lo ahorrado llega a lo esperado (con un margen de 5 puntos).
 * - 'retrasado': por debajo de lo esperado, o la fecha ya pasó.
 * Devuelve null cuando no hay datos suficientes para opinar: sin fecha, con la fecha anterior
 * a la creación o en la primera semana.
 */
export type GoalPace = { status: 'conseguido' | 'en-linea' | 'retrasado'; expected: number | null };

export const PACE_TOLERANCE = 0.05;
export const PACE_MIN_DAYS = 7;

const dayIndex = (d: ISODate) => {
  const { year, month, day } = parseISODate(d);
  return Math.round(Date.UTC(year, month, day) / 86_400_000);
};

export function goalPace(g: SavingsGoal, today: ISODate): GoalPace | null {
  if (g.saved >= g.target) return { status: 'conseguido', expected: null };
  if (!g.targetDate) return null;
  if (g.targetDate < today) return { status: 'retrasado', expected: 1 };
  const start = dayIndex(g.createdAt.slice(0, 10));
  const total = dayIndex(g.targetDate) - start;
  const elapsed = dayIndex(today) - start;
  if (total <= 0 || elapsed < PACE_MIN_DAYS) return null;
  const expected = Math.min(1, elapsed / total);
  return { status: ratio(g.saved, g.target) + PACE_TOLERANCE >= expected ? 'en-linea' : 'retrasado', expected };
}

/** Movimientos de un objetivo (aportaciones y retiradas), más recientes primero. */
export const goalMovements = (goalId: string, txs: readonly Transaction[]): Transaction[] =>
  txs.filter((t) => t.goalId === goalId).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

/** Neto de los movimientos de un objetivo: aportaciones (gastos) − retiradas (ingresos). */
export function goalMovementsNet(goalId: string, txs: readonly Transaction[]): Cents {
  let net = 0;
  for (const t of txs) if (t.goalId === goalId) net += t.type === 'gasto' ? t.amount : -t.amount;
  return net;
}

/**
 * Objetivos con lo ahorrado real: lo que ya tenían + sus aportaciones − sus retiradas (nunca
 * por debajo de cero). Es la única forma de calcularlo: así no hay dos cifras que sincronizar.
 */
export const withContributions = (goals: readonly SavingsGoal[], txs: readonly Transaction[]): SavingsGoal[] =>
  goals.map((g) => ({ ...g, saved: Math.max(0, g.saved + goalMovementsNet(g.id, txs)) }));

/** Objetivos activos (no finalizados). */
export const activeGoals = (goals: readonly SavingsGoal[]) => goals.filter((g) => !g.finishedAt);
/** Objetivos finalizados, del más reciente al más antiguo. */
export const finishedGoals = (goals: readonly SavingsGoal[]) => goals.filter((g) => g.finishedAt).sort((a, b) => (b.finishedAt ?? '').localeCompare(a.finishedAt ?? ''));
