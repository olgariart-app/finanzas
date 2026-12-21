import { describe, expect, it } from 'vitest';
import { applyContribution, createGoal, goalProgress, sortGoals, validateGoal } from '../src/core/goals';
import { monthlyActivity, mostActiveMonths } from '../src/core/stats';
import { defaultCategories, subcategoriesOf } from '../src/core/categories';
import { addSubcategory } from '../src/core/categoryEdit';
import { validateTransaction } from '../src/core/transactions';
import { tx } from './helpers';

const input = { name: ' Viaje a Japón ', icon: 'plane' as const, target: 300_000, saved: 120_000, targetDate: '2027-05-15' };
const g = createGoal(input, 'g1', '2026-12-20T10:00:00Z');

describe('objetivos de ahorro', () => {
  it('validación', () => {
    expect(validateGoal(input)).toEqual({});
    expect(validateGoal({ ...input, name: ' ' }).name).toBe('goalNameRequired');
    expect(validateGoal({ ...input, target: 0 }).target).toBe('targetRequired');
    expect(validateGoal({ ...input, saved: -1 }).saved).toBe('savedInvalid');
    expect(validateGoal({ ...input, targetDate: '2027-02-30' }).targetDate).toBe('invalidDate');
    expect(validateGoal({ ...input, targetDate: null })).toEqual({}); // la fecha es opcional
  });
  it('progreso: 40 %, faltan 1.800 €, 6 meses (dic a may) → 300 €/mes', () => {
    const p = goalProgress(g, '2026-12-20');
    expect(g.name).toBe('Viaje a Japón');
    expect(p).toMatchObject({ progress: 0.4, remaining: 180_000, reached: false, monthsLeft: 6, perMonth: 30_000, overdue: false });
  });
  it('sin fecha: sin cuota mensual', () => {
    expect(goalProgress({ ...g, targetDate: null }, '2026-12-20')).toMatchObject({ monthsLeft: null, perMonth: null });
  });
  it('conseguido y vencido', () => {
    expect(goalProgress({ ...g, saved: 310_000 }, '2026-12-20')).toMatchObject({ progress: 1, remaining: 0, reached: true, perMonth: null });
    expect(goalProgress(g, '2027-06-01').overdue).toBe(true);
  });
  it('aportar y retirar sin bajar de cero', () => {
    expect(applyContribution(g, 5_000, 'x').saved).toBe(125_000);
    expect(applyContribution(g, -500_000, 'x').saved).toBe(0);
  });
  it('orden: en curso por fecha, conseguidos al final', () => {
    const a = { ...g, id: 'a', targetDate: '2027-09-01' };
    const b = { ...g, id: 'b', targetDate: '2027-02-01' };
    const c = { ...g, id: 'c', saved: 400_000 };
    const d = { ...g, id: 'd', targetDate: null };
    expect(sortGoals([c, a, d, b]).map((x) => x.id)).toEqual(['b', 'a', 'd', 'c']);
  });
});

describe('ingresos', () => {
  it('Salario, Extra y Ahorros (retiradas) por defecto; las propias se pueden añadir', () => {
    const cats = defaultCategories();
    expect(subcategoriesOf(cats, 'ing')).toEqual(['Salario', 'Extra', 'Ahorros']);
    const base = { type: 'ingreso' as const, categoryId: 'ing' as const, amount: 100, date: '2026-12-20', description: '' };
    expect(validateTransaction({ ...base, subcategory: 'Freelance' }, cats).subcategory).toBeDefined();
    const r = addSubcategory(cats, 'ing', 'Freelance', (k) => k);
    expect(r.ok && validateTransaction({ ...base, subcategory: 'Freelance' }, r.categories)).toEqual({});
  });
});

describe('actividad por mes', () => {
  const txs = [tx('2026-01-02', 'gasto', 'nec', 'Súper', 1), tx('2026-01-09', 'gasto', 'nec', 'Súper', 1), tx('2026-03-01', 'ingreso', 'ing', 'Salario', 1), tx('2025-03-01', 'gasto', 'nec', 'Súper', 1)];
  it('cuenta movimientos por mes del año pedido', () => expect(monthlyActivity(txs, 2026)).toEqual([2, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]));
  it('meses más activos, sin inventar meses vacíos', () => expect(mostActiveMonths(monthlyActivity(txs, 2026))).toEqual([0, 2]));
});
