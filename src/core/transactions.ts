// Crear y validar movimientos.
import { subcategoriesOf } from './categories';
import { isValidISODate } from './dates';
import type { CategoryId, Cents, ISODate, ISODateTime, Profile, Transaction, TransactionType } from './types';

export const MAX_AMOUNT: Cents = 100_000_000; // 1 millón de euros
export const MAX_DESCRIPTION = 60;

export type TransactionInput = {
  type: TransactionType;
  categoryId: CategoryId;
  subcategory: string;
  amount: Cents | null;
  date: ISODate;
  description: string;
};

export type ValidationErrors = Partial<Record<keyof TransactionInput, string>>;

export function validateTransaction(input: TransactionInput, custom?: Profile['customSubcategories']): ValidationErrors {
  const e: ValidationErrors = {};
  if (input.type !== 'gasto' && input.type !== 'ingreso') e.type = 'Tipo no válido';
  if ((input.type === 'ingreso') !== (input.categoryId === 'ing')) e.categoryId = 'La categoría no corresponde al tipo';
  else if (!subcategoriesOf(input.categoryId, custom).includes(input.subcategory)) e.subcategory = 'Subcategoría no válida';
  if (input.amount === null || !Number.isInteger(input.amount) || input.amount <= 0) e.amount = 'Escribe una cantidad';
  else if (input.amount > MAX_AMOUNT) e.amount = 'Cantidad demasiado grande';
  if (!isValidISODate(input.date)) e.date = 'Fecha no válida';
  if (input.description.length > MAX_DESCRIPTION) e.description = `Máximo ${MAX_DESCRIPTION} caracteres`;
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
  };
}
