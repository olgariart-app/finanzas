// Objetivos de ahorro: validación y progreso. Lógica pura.
import { isValidISODate, parseISODate } from './dates';
import { ratio } from './money';
import type { Cents, GoalIcon, ISODate, ISODateTime, SavingsGoal } from './types';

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
