// Fechas locales en formato AAAA-MM-DD (sin zonas horarias).
import type { ISODate } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

export const toISODate = (d: Date): ISODate => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const isoDate = (year: number, month: number, day: number): ISODate => `${year}-${pad(month + 1)}-${pad(day)}`;

export const parseISODate = (s: ISODate): { year: number; month: number; day: number } => ({
  year: Number(s.slice(0, 4)),
  month: Number(s.slice(5, 7)) - 1,
  day: Number(s.slice(8, 10)),
});

export const isValidISODate = (s: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const { year, month, day } = parseISODate(s);
  const d = new Date(year, month, day);
  return d.getFullYear() === year && d.getMonth() === month && d.getDate() === day;
};

export const daysInMonth = (year: number, month: number): number => new Date(year, month + 1, 0).getDate();

/** Día de la semana empezando en lunes (0 = lunes … 6 = domingo). */
export const weekdayMondayFirst = (s: ISODate): number => {
  const { year, month, day } = parseISODate(s);
  return (new Date(year, month, day).getDay() + 6) % 7;
};

/** Meses del año ya empezados a fecha `now` (12 si el año ya pasó, 0 si es futuro). */
export function monthsElapsed(year: number, now: Date): number {
  if (year < now.getFullYear()) return 12;
  if (year > now.getFullYear()) return 0;
  return now.getMonth() + 1;
}

export const previousMonth = (year: number, month: number) => (month === 0 ? { year: year - 1, month: 11 } : { year, month: month - 1 });
export const nextMonth = (year: number, month: number) => (month === 11 ? { year: year + 1, month: 0 } : { year, month: month + 1 });


/** Suma días a una fecha. */
export function addDays(d: ISODate, n: number): ISODate {
  const { year, month, day } = parseISODate(d);
  return toISODate(new Date(year, month, day + n));
}

/**
 * Rango de un periodo [desde, hasta) con el mes financiero empezando el día `startDay`.
 * Con día 1 son los meses naturales. El mes «M» va del día `startDay` de M al día anterior del
 * mismo día de M+1. El año, del día `startDay` de enero al de enero siguiente.
 * Las fechas de los movimientos no cambian: solo a qué periodo pertenecen.
 */
export function periodRange(p: { year: number; month?: number }, startDay = 1): { from: ISODate; to: ISODate } {
  const d = Math.min(28, Math.max(1, startDay));
  if (p.month === undefined) return { from: isoDate(p.year, 0, d), to: isoDate(p.year + 1, 0, d) };
  const n = nextMonth(p.year, p.month);
  return { from: isoDate(p.year, p.month, d), to: isoDate(n.year, n.month, d) };
}

/** Mes financiero al que pertenece una fecha. */
export function financialMonthOf(date: ISODate, startDay = 1): { year: number; month: number } {
  const { year, month, day } = parseISODate(date);
  return day >= startDay ? { year, month } : previousMonth(year, month);
}

/** Días entre dos fechas (to − from). */
export function daysBetweenISO(from: ISODate, to: ISODate): number {
  const a = parseISODate(from);
  const b = parseISODate(to);
  return Math.round((Date.UTC(b.year, b.month, b.day) - Date.UTC(a.year, a.month, a.day)) / 86_400_000);
}
