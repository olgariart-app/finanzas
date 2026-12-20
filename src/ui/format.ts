// Presentación de cifras y fechas (solo formato: los cálculos están en core).
import { MONTH_NAMES, MONTH_SHORT, parseISODate } from '../core/dates';
import type { Cents, ISODate } from '../core/types';

const euro0 = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const euro2 = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 1.234 € (sin decimales) o 1.234,56 € con decimals. */
export const euros = (cents: Cents, decimals = false) => (decimals ? euro2 : euro0).format(cents / 100);

/** Versión corta para espacios pequeños: 17,6k € a partir de 10.000 €. */
export const eurosShort = (cents: Cents) => (Math.abs(cents) >= 1_000_000 ? `${(cents / 100_000).toFixed(1).replace('.', ',')}k €` : euros(cents));

export const signedEuros = (cents: Cents, type: 'gasto' | 'ingreso') => `${type === 'ingreso' ? '+' : '−'}${euros(cents, true)}`;

export const percent = (ratio: number) => `${Math.round(ratio * 100)} %`;

export const changeLabel = (c: number | null) => (c === null ? '' : `${c >= 0 ? '+' : '−'}${Math.abs(Math.round(c * 100))} % vs anterior`);

export const monthName = (m: number) => MONTH_NAMES[m];
export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** «20 dic» */
export function shortDate(d: ISODate): string {
  const { month, day } = parseISODate(d);
  return `${day} ${MONTH_SHORT[month].toLowerCase()}`;
}

/** «20 de diciembre» */
export function longDate(d: ISODate): string {
  const { month, day } = parseISODate(d);
  return `${day} de ${MONTH_NAMES[month]}`;
}

/** Céntimos → texto para un campo editable: 2350 → «23,5». */
export const centsToInput = (cents: Cents) => String(cents / 100).replace('.', ',');
