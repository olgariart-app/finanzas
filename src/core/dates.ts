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

export const MONTH_NAMES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const MONTH_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
export const WEEKDAY_INITIALS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
export const WEEKDAY_NAMES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
