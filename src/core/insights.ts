// Observaciones breves sobre un mes, calculadas a partir de los movimientos. Lógica pura:
// devuelve códigos y cifras; la interfaz pone el texto en cada idioma.
//
// Criterios:
// - El gasto se compara con el mes anterior en el mismo tramo: si el mes está en curso, del
//   día 1 al día de hoy en los dos meses; si ya terminó, el mes entero.
// - El ahorro (ingresos − gasto) solo se compara entre meses terminados con ingresos: a mitad
//   de mes faltaría parte de los movimientos. En el mes en curso se da el porcentaje «por ahora».
// - Bajar el gasto y ahorrar más son observaciones distintas: una puede darse sin la otra.
// - Sin movimientos, o en un mes que aún no ha empezado, no se saca ninguna conclusión.
import { expenseCategories, isSavingCategory } from './categories';
import { addDays, daysBetweenISO, periodRange, previousMonth, toISODate } from './dates';
import { ratio } from './money';
import { summarize, transactionsInPeriod } from './stats';
import type { BucketId, Cents, Profile, Transaction } from './types';

export type Insight =
  | { code: 'gasto-menos' | 'gasto-mas'; amount: Cents; partial: boolean; prevYear: number; prevMonth: number }
  | { code: 'gasto-igual'; partial: boolean; prevYear: number; prevMonth: number }
  | { code: 'ahorro-mas' | 'ahorro-menos'; amount: Cents; prevYear: number; prevMonth: number }
  | { code: 'tasa-ahorro'; rate: number; partial: boolean }
  | { code: 'deficit'; amount: Cents; partial: boolean }
  | { code: 'sin-ingresos' }
  | { code: 'categoria-principal'; bucketId: BucketId; share: number }
  | { code: 'sin-datos' };

/** Diferencias de menos de 1 € se consideran iguales. */
const SAME = 100;

/** Consumo (sin dinero apartado) entre dos fechas [from, to). */
const consumptionBetween = (txs: readonly Transaction[], profile: Profile, from: string, to: string): Cents =>
  txs.filter((t) => t.type === 'gasto' && t.date >= from && t.date < to && !isSavingCategory(profile.categories, t.categoryId)).reduce((s, t) => s + t.amount, 0);

/**
 * Observaciones de un mes financiero (empieza el día `profile.monthStartDay`). Si el mes está
 * en curso, el gasto se compara con los mismos primeros días del mes anterior.
 */
export function monthInsights(txs: readonly Transaction[], profile: Profile, year: number, month: number, now: Date): Insight[] {
  const S = profile.monthStartDay;
  const today = toISODate(now);
  const cur = periodRange({ year, month }, S);
  const prev = previousMonth(year, month);
  const before = periodRange(prev, S);
  const list = transactionsInPeriod(txs, { year, month, startDay: S });
  if (cur.from > today || !list.length) return [{ code: 'sin-datos' }];
  const partial = today < cur.to;
  const prevList = transactionsInPeriod(txs, { ...prev, startDay: S });
  const s = summarize(txs, profile, { year, month }, now);
  const ps = summarize(txs, profile, prev, now);
  const out: Insight[] = [];
  const p = { prevYear: prev.year, prevMonth: prev.month };

  // 1. Gasto frente al mes anterior, en el mismo tramo de días.
  if (prevList.length) {
    const days = partial ? daysBetweenISO(cur.from, today) + 1 : daysBetweenISO(cur.from, cur.to);
    const curSpent = consumptionBetween(txs, profile, cur.from, partial ? addDays(cur.from, days) : cur.to);
    const prevEnd = partial ? addDays(before.from, Math.min(days, daysBetweenISO(before.from, before.to))) : before.to;
    const diff = curSpent - consumptionBetween(txs, profile, before.from, prevEnd);
    if (Math.abs(diff) < SAME) out.push({ code: 'gasto-igual', partial, ...p });
    else out.push({ code: diff < 0 ? 'gasto-menos' : 'gasto-mas', amount: Math.abs(diff), partial, ...p });
  }

  // 2. Ahorro: comparación solo con meses terminados; si no, el porcentaje del mes.
  if (!s.income) out.push({ code: 'sin-ingresos' });
  else if (!partial && ps.income && Math.abs(s.saved - ps.saved) >= SAME) out.push({ code: s.saved > ps.saved ? 'ahorro-mas' : 'ahorro-menos', amount: Math.abs(s.saved - ps.saved), ...p });
  else if (s.saved < 0) out.push({ code: 'deficit', amount: -s.saved, partial });
  else out.push({ code: 'tasa-ahorro', rate: s.savingsRate, partial });

  // 3. Categoría de consumo con más gasto.
  const top = expenseCategories(profile.categories)
    .filter((c) => !c.isSaving)
    .reduce<{ id: BucketId; v: Cents } | null>((best, c) => ((s.byBucket[c.id] ?? 0) > (best?.v ?? 0) ? { id: c.id, v: s.byBucket[c.id] } : best), null);
  if (top) out.push({ code: 'categoria-principal', bucketId: top.id, share: ratio(top.v, s.spent) });

  return out.slice(0, 3);
}
