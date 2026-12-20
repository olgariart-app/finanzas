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
import { BUCKETS, isSavingCategory } from './categories';
import { daysInMonth, parseISODate, previousMonth } from './dates';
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

const consumptionUpTo = (txs: readonly Transaction[], year: number, month: number, day: number): Cents =>
  transactionsInPeriod(txs, { year, month })
    .filter((t) => t.type === 'gasto' && !isSavingCategory(t.categoryId) && parseISODate(t.date).day <= day)
    .reduce((s, t) => s + t.amount, 0);

export function monthInsights(txs: readonly Transaction[], profile: Profile, year: number, month: number, now: Date): Insight[] {
  const isFuture = year > now.getFullYear() || (year === now.getFullYear() && month > now.getMonth());
  const list = transactionsInPeriod(txs, { year, month });
  if (isFuture || !list.length) return [{ code: 'sin-datos' }];
  const partial = year === now.getFullYear() && month === now.getMonth();
  const prev = previousMonth(year, month);
  const prevList = transactionsInPeriod(txs, prev);
  const s = summarize(txs, profile, { year, month }, now);
  const ps = summarize(txs, profile, prev, now);
  const out: Insight[] = [];
  const p = { prevYear: prev.year, prevMonth: prev.month };

  // 1. Gasto frente al mes anterior, en el mismo tramo de días.
  if (prevList.length) {
    const day = partial ? now.getDate() : daysInMonth(year, month);
    const cur = consumptionUpTo(txs, year, month, day);
    const before = consumptionUpTo(txs, prev.year, prev.month, partial ? Math.min(day, daysInMonth(prev.year, prev.month)) : 31);
    const diff = cur - before;
    if (Math.abs(diff) < SAME) out.push({ code: 'gasto-igual', partial, ...p });
    else out.push({ code: diff < 0 ? 'gasto-menos' : 'gasto-mas', amount: Math.abs(diff), partial, ...p });
  }

  // 2. Ahorro: comparación solo con meses terminados; si no, el porcentaje del mes.
  if (!s.income) out.push({ code: 'sin-ingresos' });
  else if (!partial && ps.income && Math.abs(s.saved - ps.saved) >= SAME) out.push({ code: s.saved > ps.saved ? 'ahorro-mas' : 'ahorro-menos', amount: Math.abs(s.saved - ps.saved), ...p });
  else if (s.saved < 0) out.push({ code: 'deficit', amount: -s.saved, partial });
  else out.push({ code: 'tasa-ahorro', rate: s.savingsRate, partial });

  // 3. Partida de consumo con más gasto.
  const top = BUCKETS.filter((b) => !b.isSaving).reduce<{ id: BucketId; v: Cents } | null>((best, b) => (s.byBucket[b.id] > (best?.v ?? 0) ? { id: b.id, v: s.byBucket[b.id] } : best), null);
  if (top) out.push({ code: 'categoria-principal', bucketId: top.id, share: ratio(top.v, s.spent) });

  return out.slice(0, 3);
}
