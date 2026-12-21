// Cifras comprobadas a mano con un mes inventado:
// ingresos 2.000 € (1.800 salario + 200 extra) · consumo: alquiler 600, súper 150, cena 50,
// mutua 60 = 860 € · apartado: ahorro 200 + inversión 100 = 300 €.
import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE } from '../src/core/profile';
import {
  budgetLines,
  change,
  consumptionBudget,
  cumulativeSavings,
  dayTotals,
  goalPath,
  monthlySummaries,
  realAllocation,
  savingsLevel,
  sortRecentFirst,
  spendIntensity,
  spendingPace,
  summarize,
  topSubcategories,
  weekdaySpending,
  yearRecords,
} from '../src/core/stats';
import { tx } from './helpers';

const now = new Date(2026, 2, 16, 12); // 16 de marzo de 2026
const profile = DEFAULT_PROFILE; // ingreso previsto 1.650 €, reparto 40/20/10/10/10/10
const march = [
  tx('2026-03-01', 'ingreso', 'ing', 'Salario', 1800),
  tx('2026-03-10', 'ingreso', 'ing', 'Extra', 200),
  tx('2026-03-02', 'gasto', 'nec', 'Alquiler', 600),
  tx('2026-03-09', 'gasto', 'nec', 'Súper', 150),
  tx('2026-03-14', 'gasto', 'oci', 'Restaurantes', 50),
  tx('2026-03-04', 'gasto', 'sal', 'Mutua', 60),
  tx('2026-03-02', 'gasto', 'aho', 'Fondo emergencia', 200),
  tx('2026-03-02', 'gasto', 'inv', 'Fondos', 100),
];
const feb = [tx('2026-02-01', 'ingreso', 'ing', 'Salario', 1600), tx('2026-02-03', 'gasto', 'nec', 'Alquiler', 600), tx('2026-02-20', 'gasto', 'oci', 'Ropa', 400)];
const all = [...feb, ...march, tx('2025-12-31', 'gasto', 'oci', 'Regalos', 99)];

describe('resumen de un mes', () => {
  const s = summarize(all, profile, { year: 2026, month: 2 }, now);
  it('ingresos, consumo, apartado, ahorro y lo que queda', () => {
    expect(s.income).toBe(200_000);
    expect(s.spent).toBe(86_000);
    expect(s.setAside).toBe(30_000);
    expect(s.saved).toBe(84_000); // ahorro neto: 2000 − 860 − 300 (lo apartado también es gasto del mes)
    expect(s.left).toBe(84_000);
    expect(s.savingsRate).toBeCloseTo(0.42);
    expect(s.byBucket).toEqual({ nec: 75_000, oci: 5_000, for: 0, sal: 6_000, aho: 20_000, inv: 10_000 });
  });
  it('sin ingresos usa el ingreso previsto como base del presupuesto', () => {
    const empty = summarize([], profile, { year: 2026, month: 0 }, now);
    expect(empty.budgetBase).toBe(165_000);
    expect(empty.savingsRate).toBe(0);
    expect(savingsLevel(empty)).toBe('sin-datos');
  });
  it('año en curso: base prevista × meses empezados (3)', () => {
    expect(summarize([], profile, { year: 2026 }, now).budgetBase).toBe(495_000);
  });
});

describe('presupuesto por partida', () => {
  const lines = budgetLines(summarize(all, profile, { year: 2026, month: 2 }, now), profile.allocation, profile.categories);
  it('objetivo = % de los ingresos', () => {
    expect(lines.find((l) => l.bucketId === 'nec')).toMatchObject({ target: 80_000, spent: 75_000, over: false });
    expect(lines.find((l) => l.bucketId === 'oci')!.target).toBe(40_000);
  });
  it('ahorro e inversión: «conseguido» al llegar al objetivo, nunca «te pasas»', () => {
    expect(lines.find((l) => l.bucketId === 'aho')).toMatchObject({ target: 20_000, reached: true, over: false });
    expect(lines.find((l) => l.bucketId === 'inv')).toMatchObject({ reached: false });
  });
  it('presupuesto de consumo = 80 % de 2.000 €', () => expect(consumptionBudget(lines, profile.categories)).toBe(160_000));
  it('febrero se pasa en ocio (400 € de 320 €)', () => {
    const f = budgetLines(summarize(all, profile, { year: 2026, month: 1 }, now), profile.allocation, profile.categories);
    expect(f.find((l) => l.bucketId === 'oci')).toMatchObject({ target: 32_000, over: true });
  });
});

describe('ritmo de gasto', () => {
  it('mes en curso: acumulado hasta hoy y previsión lineal', () => {
    const p = spendingPace(all, profile.categories, 2026, 2, 160_000, now);
    expect(p.days).toBe(31);
    expect(p.isCurrentMonth).toBe(true);
    expect(p.spentSoFar).toBe(86_000);
    expect(p.cumulative[15]).toBe(86_000);
    expect(p.cumulative[16]).toBeNull();
    expect(p.projection).toBe(Math.round((86_000 / 16) * 31));
    expect(p.ideal[30]).toBe(160_000);
  });
  it('mes futuro: sin acumulado', () => {
    const p = spendingPace(all, profile.categories, 2026, 5, 100_000, now);
    expect(p.cumulative.every((v) => v === null)).toBe(true);
    expect(p.projection).toBe(0);
  });
});

describe('rankings y calendario', () => {
  const m = all.filter((t) => t.date.startsWith('2026-03'));
  it('subcategorías de consumo de mayor a menor (sin ahorro)', () => {
    expect(topSubcategories(m, profile.categories).map((x) => x.subcategory)).toEqual(['Alquiler', 'Súper', 'Mutua', 'Restaurantes']);
  });
  it('día de la semana más caro: lunes 2 de marzo (alquiler)', () => {
    const w = weekdaySpending(m, profile.categories);
    expect(w.maxIndex).toBe(0);
    expect(w.totals[0]).toBe(75_000); // 2 y 9 de marzo son lunes
  });
  it('totales por día', () => {
    const d = dayTotals(all, profile.categories, 2026, 2);
    expect(d.get('2026-03-02')).toEqual({ spent: 60_000, income: 0, count: 3 });
    expect(d.get('2026-03-01')).toEqual({ spent: 0, income: 180_000, count: 1 });
  });
  it('intensidad del calendario', () => {
    expect(spendIntensity(0, 100)).toBe(-1);
    expect(spendIntensity(10, 100)).toBe(0);
    expect(spendIntensity(100, 100)).toBe(3);
  });
  it('recientes: por fecha y luego por hora de creación', () => {
    const a = tx('2026-03-20', 'gasto', 'oci', 'Planes', 1, { createdAt: '2026-03-20T09:00:00Z' });
    const b = tx('2026-03-20', 'gasto', 'oci', 'Planes', 1, { createdAt: '2026-03-20T18:00:00Z' });
    expect(sortRecentFirst([a, ...march, b]).slice(0, 2)).toEqual([b, a]);
  });
});

describe('año', () => {
  const months = monthlySummaries(all, profile, 2026, now);
  const year = summarize(all, profile, { year: 2026 }, now);
  it('ahorro acumulado solo hasta el mes actual', () => {
    expect(cumulativeSavings(months, 3)).toEqual([0, 60_000, 144_000, null, null, null, null, null, null, null, null, null]);
  });
  it('camino al objetivo', () => expect(goalPath(1_200_000)[11]).toBe(1_200_000));
  it('récords entre meses con ingresos', () => {
    expect(yearRecords(months, year, 3)).toEqual({
      bestMonth: { month: 2, saved: 84_000 },
      priciestMonth: { month: 1, spent: 100_000 },
      averageSpent: Math.round(186_000 / 3),
      averageIncome: Math.round(360_000 / 3),
    });
  });
  it('reparto real suma 100', () => {
    const r = realAllocation(year);
    expect(Object.values(r).reduce((a, b) => a + b, 0)).toBeCloseTo(100);
  });
  it('variación', () => {
    expect(change(150, 100)).toBe(0.5);
    expect(change(1, 0)).toBeNull();
  });
});
