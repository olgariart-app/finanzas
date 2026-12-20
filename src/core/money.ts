// Conversión de importes. Se trabaja siempre en céntimos enteros.
import type { Cents } from './types';

export const toCents = (euros: number): Cents => Math.round(euros * 100);
export const toEuros = (cents: Cents): number => cents / 100;

/**
 * Lee un importe escrito por la persona: «12,50», «1.250,5», «12.5», «€ 40».
 * Devuelve céntimos o null si no es un número válido.
 */
export function parseAmount(text: string): Cents | null {
  let s = String(text ?? '').trim().replace(/[\s€]/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); // «1.250» = mil doscientos cincuenta
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? toCents(n) : null;
}

/** Proporción segura: 0 si el divisor es 0. */
export const ratio = (part: number, whole: number): number => (whole ? part / whole : 0);
