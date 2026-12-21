// Crear y validar movimientos.
import { findCategory, isGoalMovement } from './categories';
import { isValidISODate } from './dates';
import type { CategoryDef, CategoryId, Cents, ISODate, ISODateTime, Transaction, TransactionType } from './types';

export const MAX_AMOUNT: Cents = 100_000_000; // 1 millón de euros
export const MAX_DESCRIPTION = 60;

export type TransactionInput = {
  type: TransactionType;
  categoryId: CategoryId;
  subcategory: string;
  amount: Cents | null;
  date: ISODate;
  description: string;
  /** Objetivo de ahorro (solo en aportaciones y retiradas). */
  goalId?: string | null;
};

/** Motivos de error (la interfaz los traduce). */
export type ValidationCode = 'invalidType' | 'categoryMismatch' | 'invalidSubcategory' | 'amountRequired' | 'amountTooLarge' | 'invalidDate' | 'futureDate' | 'descriptionTooLong' | 'notFound' | 'goalRequired' | 'goalNotFound' | 'goalNotAllowed' | 'withdrawTooLarge';

export type ValidationErrors = Partial<Record<keyof TransactionInput, ValidationCode>>;

/**
 * `cats`: categorías actuales; la categoría tiene que existir, ser del mismo tipo y contener la
 * subcategoría. `keep`: la categoría y subcategoría que ya tenía un movimiento que se edita (se
 * admiten aunque ya no existan, para no obligar a cambiar el historial).
 * `today`: si se indica, no se admiten fechas futuras (un movimiento es algo que ya ha pasado).
 * `goalIds`: si se indica, el objetivo del movimiento tiene que existir.
 */
export function validateTransaction(
  input: TransactionInput,
  cats: readonly CategoryDef[],
  opts: { today?: ISODate; goalIds?: readonly string[]; keep?: { categoryId: CategoryId; subcategory: string } } = {},
): ValidationErrors {
  const e: ValidationErrors = {};
  if (input.type !== 'gasto' && input.type !== 'ingreso') e.type = 'invalidType';
  const kept = opts.keep && opts.keep.categoryId === input.categoryId && opts.keep.subcategory === input.subcategory;
  const cat = findCategory(cats, input.categoryId);
  if (!kept) {
    if (!cat || cat.kind !== input.type) e.categoryId = 'categoryMismatch';
    else if (!cat.subcategories.some((s) => s.key === input.subcategory)) e.subcategory = 'invalidSubcategory';
  }
  if (input.amount === null || !Number.isInteger(input.amount) || input.amount <= 0) e.amount = 'amountRequired';
  else if (input.amount > MAX_AMOUNT) e.amount = 'amountTooLarge';
  if (!isValidISODate(input.date)) e.date = 'invalidDate';
  else if (opts.today && input.date > opts.today) e.date = 'futureDate';
  if (input.goalId) {
    if (!isGoalMovement(input.categoryId, input.subcategory)) e.goalId = 'goalNotAllowed';
    else if (opts.goalIds && !opts.goalIds.includes(input.goalId)) e.goalId = 'goalNotFound';
  }
  if (input.description.length > MAX_DESCRIPTION) e.description = 'descriptionTooLong';
  return e;
}

export const isValid = (e: ValidationErrors) => Object.keys(e).length === 0;

/** Crea un movimiento a partir de datos ya validados. */
export function createTransaction(input: TransactionInput, id: string, createdAt: ISODateTime): Transaction {
  return {
    id,
    date: input.date,
    type: input.type,
    categoryId: input.categoryId,
    subcategory: input.subcategory,
    amount: input.amount ?? 0,
    description: input.description.trim(),
    createdAt,
    ...(input.goalId && isGoalMovement(input.categoryId, input.subcategory) ? { goalId: input.goalId } : {}),
  };
}
