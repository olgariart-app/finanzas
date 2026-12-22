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
  if (!/^-?\d+(\.\d{1,2})?$/.test(s)) return null; // como mucho dos decimales
  const n = Number(s);
  return Number.isFinite(n) ? toCents(n) : null;
}

/**
 * Limpia lo que se escribe o se pega en un campo de importe para que nunca tenga más de dos
 * decimales. Acepta coma o punto como separador decimal y deja el que se ha usado.
 * - Al escribir: solo cifras y un separador; un tercer decimal no entra.
 * - Al pegar (`pasted`): quita símbolos y espacios y entiende los miles («1.250,50», «1,250.50»,
 *   «1.250»). Si sobran decimales, se queda con dos (redondeando no: recortando, como al escribir).
 */
export function cleanAmountInput(text: string, pasted = false): string {
  let s = String(text ?? '').replace(/[\s\u00a0\u202f€$£]|CHF/g, '');
  if (pasted) {
    const lastSep = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
    const onlyThousands = /^\d{1,3}([.,]\d{3})+$/.test(s) && (s.match(/[.,]/g) ?? []).length > 1;
    const thousandDot = /^\d{1,3}(\.\d{3})+$/.test(s);
    if (onlyThousands || thousandDot) s = s.replace(/[.,]/g, '');
    else if (lastSep >= 0) {
      const sep = s[lastSep];
      s = s.slice(0, lastSep).replace(/[^\d]/g, '') + sep + s.slice(lastSep + 1).replace(/[^\d]/g, '');
    } else s = s.replace(/[^\d]/g, '');
  }
  s = s.replace(/[^\d.,]/g, '');
  const i = s.search(/[.,]/);
  if (i === -1) return s.slice(0, 12);
  const whole = s.slice(0, i).slice(0, 12);
  const dec = s.slice(i + 1).replace(/[.,]/g, '').slice(0, 2);
  return `${whole || '0'}${s[i]}${dec}`;
}

/** Proporción segura: 0 si el divisor es 0. */
export const ratio = (part: number, whole: number): number => (whole ? part / whole : 0);
