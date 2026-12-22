// 0.12: mes financiero, fijos con cambios desde un mes, categorías editables, combinar copias,
// informes y migración de la estructura 5 a la 6.
import { describe, expect, it } from 'vitest';
import { buildBackup, checkBackup, normalizeData } from '../src/core/backup/format';
import { mergeData } from '../src/core/backup/merge';
import { defaultCategories, findCategory, presetFor, ALLOCATION_PRESETS, allocationTotal } from '../src/core/categories';
import { addCategory, deleteCategory, deleteSubcategory, moveCategory, moveSubcategoryTo, renameSubcategory, updateCategory } from '../src/core/categoryEdit';
import { financialMonthOf, periodRange } from '../src/core/dates';
import { confirmOccurrence, monthPlan, upcomingOccurrences } from '../src/core/monthPlan';
import { DEFAULT_PROFILE, normalizeProfile } from '../src/core/profile';
import { changeRuleFrom, configAt, createRule, occurrenceTransaction } from '../src/core/recurring';
import { monthReport, yearReport } from '../src/core/report';
import { summarize } from '../src/core/stats';
import type { AppData } from '../src/core/types';
import { tx } from './helpers';

const P = DEFAULT_PROFILE;
const empty: AppData = { profile: P, transactions: [], recurring: [], goals: [] };

describe('mes financiero', () => {
  it('con día 25: diciembre va del 25 de diciembre al 24 de enero', () => {
    expect(periodRange({ year: 2026, month: 11 }, 25)).toEqual({ from: '2026-12-25', to: '2027-01-25' });
    expect(financialMonthOf('2026-12-21', 25)).toEqual({ year: 2026, month: 10 });
    expect(financialMonthOf('2026-12-26', 25)).toEqual({ year: 2026, month: 11 });
  });
  it('cambia a qué mes pertenece un movimiento, no su fecha', () => {
    const txs = [tx('2026-11-26', 'ingreso', 'ing', 'Salario', 2000), tx('2026-12-10', 'gasto', 'nec', 'Súper', 100)];
    const p25 = { ...P, monthStartDay: 25 };
    const s = summarize(txs, p25, { year: 2026, month: 10 }, new Date(2026, 11, 20));
    expect(s.income).toBe(200_000);
    expect(s.spent).toBe(10_000);
    expect(summarize(txs, P, { year: 2026, month: 10 }, new Date(2026, 11, 20)).spent).toBe(0);
    expect(txs[0].date).toBe('2026-11-26');
  });
  it('lo libre hasta fin de mes usa el periodo en curso', () => {
    const p = monthPlan([], [], { ...P, monthStartDay: 25 }, '2026-12-21');
    expect(p.daysLeft).toBe(4); // 21, 22, 23 y 24
  });
});

describe('fijos: cambiar desde un mes sin tocar los anteriores', () => {
  const salary = createRule({ type: 'ingreso', categoryId: 'ing', subcategory: 'Salario', amount: 150_000, date: '2026-01-28', description: 'Nómina' }, 'sal', '2026-01-01T00:00:00Z');
  const raised = changeRuleFrom(salary, '2026-07', { categoryId: 'ing', subcategory: 'Salario', amount: 170_000, description: 'Nómina', dayOfMonth: 28 });
  it('enero-junio 1500 € y desde julio 1700 €', () => {
    expect(configAt(raised, '2026-06').amount).toBe(150_000);
    expect(configAt(raised, '2026-07').amount).toBe(170_000);
    expect(configAt(raised, '2026-12').amount).toBe(170_000);
    expect(occurrenceTransaction(raised, '2026-03').amount).toBe(150_000);
    expect(occurrenceTransaction(raised, '2026-09').amount).toBe(170_000);
  });
  it('los movimientos ya confirmados no cambian y las previsiones usan el importe nuevo', () => {
    const c = confirmOccurrence(salary, '2026-05', [], { date: '2026-05-28', amount: 150_000 }, '2026-12-20', '');
    if (!c.ok) throw new Error();
    const after = changeRuleFrom(salary, '2026-07', { ...configAt(salary, '2026-07'), amount: 170_000 });
    expect(c.transaction.amount).toBe(150_000);
    const next = upcomingOccurrences([{ ...after, generatedThrough: '2026-11' }], [c.transaction], '2026-12-20').map((o) => o.config.amount);
    expect(next).toEqual([170_000, 170_000]);
  });
  it('un cambio posterior sustituye a los que empiezan después; desde el inicio cambia la original', () => {
    const again = changeRuleFrom(raised, '2026-05', { ...configAt(raised, '2026-05'), amount: 160_000 });
    expect(again.changes?.map((c) => c.fromMonth)).toEqual(['2026-05']);
    expect(configAt(again, '2026-08').amount).toBe(160_000);
    const fromStart = changeRuleFrom(raised, '2026-01', { ...configAt(raised, '2026-01'), dayOfMonth: 30 });
    expect(fromStart).toMatchObject({ dayOfMonth: 30, changes: [] });
  });
});

describe('categorías editables', () => {
  const cats = defaultCategories();
  it('las de serie: Ropa y Mascota en Necesidades, sin Hogar; Objetivos con «Objetivo»', () => {
    const nec = findCategory(cats, 'nec')!.subcategories.map((s) => s.key);
    expect(nec).toEqual(expect.arrayContaining(['Ropa', 'Mascota']));
    expect(nec).not.toContain('Hogar');
    expect(findCategory(cats, 'oci')!.subcategories.map((s) => s.key)).not.toContain('Ropa');
    expect(findCategory(cats, 'aho')!.subcategories.map((s) => s.key)).toContain('Objetivo');
  });
  it('crear: entra en el reparto con 0 %; renombrar, icono, color y orden', () => {
    const r = addCategory(cats, P.allocation, { id: 'c-1', kind: 'gasto', name: 'Hogar', icon: 'house', color: '#4ECDC0' });
    expect(r.allocation['c-1']).toBe(0);
    expect(allocationTotal(r.allocation, r.categories)).toBe(100);
    const named = updateCategory(r.categories, 'nec', { name: 'Básicos', color: '#8DB6FF' });
    expect(findCategory(named, 'nec')).toMatchObject({ name: 'Básicos', color: '#8DB6FF' });
    expect(moveCategory(named, 'oci', -1).map((c) => c.id).slice(0, 2)).toEqual(['oci', 'nec']);
    expect(r.categories.map((c) => c.id).slice(-2)).toEqual(['c-1', 'ing']); // la nueva, con las de gasto
    expect(moveCategory(named, 'ing', -1).at(-1)!.id).toBe('ing'); // no se mezcla con las de gasto
  });
  it('borrar con movimientos exige destino y suma su porcentaje al destino', () => {
    expect(deleteCategory(cats, P.allocation, 'for', true, null)).toEqual({ ok: false, error: 'targetRequired' });
    const r = deleteCategory(cats, P.allocation, 'for', true, { categoryId: 'oci', subcategory: 'Planes' });
    if (!r.ok) throw new Error();
    expect(r.allocation.oci).toBe(30);
    expect(r.allocation).not.toHaveProperty('for');
    expect(deleteCategory(cats, P.allocation, 'aho', false, null)).toEqual({ ok: false, error: 'required' });
  });
  it('subcategorías: renombrar solo cambia el nombre visible; las de objetivos no se tocan', () => {
    const r = renameSubcategory(cats, 'nec', 'Súper', 'Supermercado', (k) => k);
    expect(r.ok && findCategory(r.categories, 'nec')!.subcategories.find((s) => s.key === 'Súper')).toEqual({ key: 'Súper', name: 'Supermercado' });
    expect(deleteSubcategory(cats, 'aho', 'Objetivo')).toEqual({ ok: false, error: 'required' });
    const m = moveSubcategoryTo(cats, 'oci', 'Viajes', 'nec');
    expect(m.ok && findCategory(m.categories, 'nec')!.subcategories.at(-1)!.key).toBe('Viajes');
  });
  it('el 50/30/20 se aplica a las de serie y deja las nuevas a 0', () => {
    const r = addCategory(cats, P.allocation, { id: 'c-2', kind: 'gasto', name: 'X', icon: 'tag', color: '#4ECDC0' });
    expect(presetFor(r.categories, ALLOCATION_PRESETS.regla503020)).toMatchObject({ nec: 50, oci: 25, 'c-2': 0 });
  });
});

describe('migración 5 → 6 y copias', () => {
  it('un perfil antiguo pasa a categorías: subcategorías propias incluidas, preferencias por defecto', () => {
    const p = normalizeProfile({ name: 'Olga', customSubcategories: { oci: ['Conciertos'], ing: ['Freelance'] } } as never);
    expect(findCategory(p.categories, 'oci')!.subcategories.map((s) => s.key)).toContain('Conciertos');
    expect(findCategory(p.categories, 'ing')!.subcategories.map((s) => s.key)).toContain('Freelance');
    expect(p).toMatchObject({ currency: 'EUR', monthStartDay: 1, weekStartsOn: 1, dateFormat: 'auto', avatar: null });
    expect(p).not.toHaveProperty('customSubcategories');
  });
  it('un movimiento antiguo de «Hogar» se conserva tal cual', () => {
    const d = normalizeData({ ...empty, transactions: [tx('2026-01-05', 'gasto', 'nec', 'Hogar', 30)] });
    expect(d.transactions[0].subcategory).toBe('Hogar');
    expect(findCategory(d.profile.categories, 'nec')!.subcategories.map((s) => s.key)).toContain('Hogar');
  });
  it('ningún movimiento se queda sin categoría', () => {
    const d = normalizeData({ ...empty, transactions: [tx('2026-01-05', 'gasto', 'c-borrada', 'Algo', 30)] });
    expect(findCategory(d.profile.categories, 'c-borrada')).toMatchObject({ kind: 'gasto', name: 'c-borrada' });
  });
  it('ida y vuelta de una copia 6 con categorías, foto, preferencias, cambios y objetivos finalizados', async () => {
    const cats = updateCategory(defaultCategories(), 'nec', { name: 'Básicos' });
    const profile = { ...P, categories: cats, currency: 'USD' as const, monthStartDay: 25, avatar: 'data:image/jpeg;base64,AAAA' };
    const rule = changeRuleFrom(createRule({ type: 'gasto', categoryId: 'nec', subcategory: 'Alquiler', amount: 70_000, date: '2026-01-05', description: '' }, 'r', ''), '2026-07', { categoryId: 'nec', subcategory: 'Alquiler', amount: 75_000, description: '', dayOfMonth: 5 });
    const goal = { id: 'g', name: 'Viaje', icon: 'plane' as const, target: 100, saved: 100, targetDate: null, finishedAt: '2026-12-01', createdAt: '', updatedAt: '' };
    const b = await buildBackup({ profile, transactions: [], recurring: [rule], goals: [goal] }, '0.12.0', '2026-12-21T10:00:00Z');
    expect(b.schemaVersion).toBe(7);
    const r = await checkBackup(JSON.stringify(b));
    if (!r.ok) throw new Error(r.error);
    expect(r.data.profile).toMatchObject({ currency: 'USD', monthStartDay: 25, avatar: 'data:image/jpeg;base64,AAAA' });
    expect(findCategory(r.data.profile.categories, 'nec')!.name).toBe('Básicos');
    expect(r.data.recurring[0].changes).toHaveLength(1);
    expect(r.data.goals[0].finishedAt).toBe('2026-12-01');
  });
});

describe('combinar una copia', () => {
  it('añade solo lo que no existe, sin duplicar ni pisar', () => {
    const a = tx('2026-12-01', 'gasto', 'nec', 'Súper', 10, { id: 'a' });
    const b = tx('2026-12-02', 'gasto', 'nec', 'Súper', 20, { id: 'b' });
    const changedA = { ...a, amount: 99_999 };
    const cur: AppData = { ...empty, transactions: [a] };
    const inc: AppData = { ...empty, transactions: [changedA, b] };
    const r = mergeData(cur, inc);
    expect(r.added).toEqual({ transactions: 1, recurring: 0, goals: 0 });
    expect(r.data.transactions.map((t) => [t.id, t.amount])).toEqual([['a', 1_000], ['b', 2_000]]);
    expect(mergeData(r.data, inc).added.transactions).toBe(0); // combinar dos veces no duplica
  });
});

describe('informes', () => {
  const txs = [
    tx('2026-11-01', 'ingreso', 'ing', 'Salario', 2000),
    tx('2026-11-03', 'gasto', 'nec', 'Alquiler', 1000),
    tx('2026-11-04', 'gasto', 'nec', 'Súper', 300),
    tx('2026-11-05', 'gasto', 'aho', 'Objetivo', 200, { goalId: 'g' }),
    tx('2026-12-01', 'ingreso', 'ing', 'Salario', 2000),
    tx('2026-12-03', 'gasto', 'oci', 'Restaurantes', 100),
  ];
  const goal = { id: 'g', name: 'Viaje', icon: 'plane' as const, target: 100_000, saved: 0, targetDate: null, createdAt: '', updatedAt: '' };
  const data: AppData = { profile: { ...P, savingsBalance: 500_000 }, transactions: txs, recurring: [], goals: [goal] };
  const now = new Date(2026, 11, 20);
  it('mensual: cifras iguales a las de la app (500 € de ahorro neto en el ejemplo)', () => {
    const r = monthReport(data, 2026, 10, now);
    expect(r).toMatchObject({ income: 200_000, expenses: 150_000, net: 50_000, balance: 550_000, count: 4 });
    expect(r.byCategory.map((l) => l.id)).toEqual(['nec', 'aho']);
    expect(r.goals[0]).toMatchObject({ contributed: 20_000, saved: 20_000 });
    expect(r.top[0].amount).toBe(200_000);
  });
  it('anual: meses, acumulado y datos principales', () => {
    const r = yearReport(data, 2026, now);
    expect(r).toMatchObject({ income: 400_000, expenses: 160_000, net: 240_000 });
    expect(r.months[10]).toEqual({ month: 10, income: 200_000, expenses: 150_000, net: 50_000 });
    expect(r.evolution[10]).toMatchObject({ income: 200_000, spent: 130_000, saved: 20_000, net: 50_000, hasData: true });
    expect(r.cumulative[10]).toBe(50_000);
    expect(r.cumulative[11]).toBe(240_000);
    expect(r.bestMonth).toBe(11);
  });
  it('sin datos: ceros y listas vacías, sin inventar cifras', () => {
    const r = monthReport(empty, 2026, 11, now);
    expect(r).toMatchObject({ income: 0, expenses: 0, net: 0, byCategory: [], top: [], count: 0 });
    expect(yearReport(empty, 2026, now)).toMatchObject({ bestMonth: null, worstMonth: null, averageExpenses: 0 });
  });
});
