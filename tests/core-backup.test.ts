import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildBackup, checkBackup } from '../src/core/backup/format';
import { DEFAULT_PROFILE, MAX_SAVINGS_BALANCE, normalizeProfile, savingsBalanceProblem } from '../src/core/profile';
import { tx } from './helpers';

const data = { profile: { ...DEFAULT_PROFILE, name: 'Olga' }, recurring: [], goals: [], transactions: [tx('2026-03-01', 'ingreso', 'ing', 'Salario', 1800), tx('2026-03-02', 'gasto', 'nec', 'Alquiler', 600)] };

describe('copia de seguridad', () => {
  it('ida y vuelta sin perder nada', async () => {
    const b = await buildBackup(data, '0.2.0', '2026-03-02T10:00:00.000Z');
    const r = await checkBackup(JSON.stringify(b));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.transactions).toHaveLength(2);
      expect(r.data.profile.name).toBe('Olga');
      expect(r.summary).toMatchObject({ transactions: 2, firstDate: '2026-03-01', lastDate: '2026-03-02', fromLegacy: false });
    }
  });
  it('detecta una copia modificada', async () => {
    const b = await buildBackup(data, '0.2.0', '2026-03-02T10:00:00.000Z');
    b.data.transactions[0].amount = 1;
    const r = await checkBackup(JSON.stringify(b));
    expect(r).toMatchObject({ ok: false });
  });
  it('rechaza lo que no es una copia', async () => {
    expect((await checkBackup('hola')).ok).toBe(false);
    expect((await checkBackup('{"a":1}')).ok).toBe(false);
  });
  it('rechaza copias de una versión más nueva', async () => {
    const b = await buildBackup(data, '0.2.0', '2026-03-02T10:00:00.000Z');
    expect((await checkBackup(JSON.stringify({ ...b, schemaVersion: 99 }))).ok).toBe(false);
  });
});

describe('copias de la primera versión (un solo HTML)', () => {
  const legacy = {
    v: 1,
    sample: false,
    profile: { name: 'Olga', income: 1650, goal: 6000, pct: { nec: 40, oci: 20, for: 10, sal: 10, aho: 10, inv: 10 } },
    tx: [
      { id: 's0', date: '2026-01-01', type: 'ingreso', cat: 'ing', sub: 'Salario', amount: 1650, desc: 'Nómina', sample: 1 },
      { id: 'mjx1abc', date: '2026-12-20', type: 'gasto', cat: 'oci', sub: 'Restaurantes', amount: 23.5, desc: 'Test', ts: 1797768000000 },
    ],
  };
  it('se convierten a euros en céntimos y conservan todo', async () => {
    const r = await checkBackup(JSON.stringify(legacy));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.summary).toMatchObject({ fromLegacy: true, transactions: 2, sampleTransactions: 1 });
    expect(r.data.profile).toMatchObject({ name: 'Olga', monthlyIncome: 165_000, annualSavingsGoal: 600_000 });
    const t = r.data.transactions.find((x) => x.description === 'Test')!;
    expect(t).toMatchObject({ amount: 2350, categoryId: 'oci', subcategory: 'Restaurantes', type: 'gasto' });
    expect(t.isSample).toBeUndefined();
  });
});

describe('copias de la estructura 1 (versiones 0.3 y 0.4)', () => {
  it('se restauran: suma de control válida y migradas a la estructura actual', async () => {
    const r = await checkBackup(readFileSync('tests/fixtures/copia-estructura-1.json', 'utf8'));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.transactions).toHaveLength(2);
    expect(r.data.recurring).toEqual([]);
    expect(r.data.profile).toMatchObject({ name: 'Olga', monthStartDay: 1, currency: 'EUR' });
    expect(r.data.profile.categories.map((c) => c.id)).toEqual(['nec', 'oci', 'for', 'sal', 'aho', 'inv', 'ing']);
  });
  it('una copia de estructura 1 modificada se rechaza', async () => {
    const b = JSON.parse(readFileSync('tests/fixtures/copia-estructura-1.json', 'utf8'));
    b.data.transactions[1].amount = 1;
    expect((await checkBackup(JSON.stringify(b))).ok).toBe(false);
  });
});

describe('copias de la estructura 2 (versiones 0.5 y 0.6)', () => {
  it('se restauran con fijos, subcategorías propias y un ingreso «Freelance» antiguo', async () => {
    const r = await checkBackup(readFileSync('tests/fixtures/copia-estructura-2.json', 'utf8'));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.transactions).toHaveLength(3);
    expect(r.data.recurring).toHaveLength(1);
    expect(r.data.goals).toEqual([]);
    expect((r.data.profile.categories.find((c) => c.id === 'oci')?.subcategories.map((s) => s.key) ?? [])).toContain('Conciertos');
    expect(r.data.transactions.find((t) => t.id === 'c')?.subcategory).toBe('Freelance');
  });
});

describe('objetivos en la copia', () => {
  it('ida y vuelta y rechazo de un objetivo inválido', async () => {
    const goal = { id: 'g1', name: 'Viaje', icon: 'plane' as const, target: 150_000, saved: 30_000, targetDate: '2027-06-30', createdAt: '2026-12-20T10:00:00Z', updatedAt: '2026-12-20T10:00:00Z' };
    const b = await buildBackup({ ...data, goals: [goal] }, '0.7.0', '2026-12-20T10:00:00.000Z');
    const r = await checkBackup(JSON.stringify(b));
    expect(r.ok && r.data.goals).toEqual([goal]);
    expect(r.ok && r.summary.goals).toBe(1);
    const bad = await buildBackup({ ...data, goals: [{ ...goal, target: -5 }] }, '0.7.0', '2026-12-20T10:00:00.000Z');
    expect(await checkBackup(JSON.stringify(bad))).toMatchObject({ ok: false, error: 'invalidGoal' });
  });
});

describe('copias de la estructura 3 (versiones 0.7 a 0.9)', () => {
  it('se restauran sin el ahorro total, que queda «no indicado»', async () => {
    const r = await checkBackup(readFileSync('tests/fixtures/copia-estructura-3.json', 'utf8'));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.transactions).toHaveLength(3);
    expect(r.data.recurring[0].generatedThrough).toBe('2026-12');
    expect(r.data.goals[0]).toMatchObject({ id: 'g1', saved: 30_000 });
    expect(r.data.profile).toMatchObject({ name: 'Olga', savingsBalance: null, savingsBalanceDate: null });
    expect(r.data.profile.categories.find((c) => c.id === 'oci')!.subcategories.map((s) => s.key)).toContain('Conciertos');
  });
  it('las de estructura 1 y 2 también llegan con el ahorro total sin indicar', async () => {
    for (const f of ['copia-estructura-1.json', 'copia-estructura-2.json']) {
      const r = await checkBackup(readFileSync(`tests/fixtures/${f}`, 'utf8'));
      expect(r.ok && r.data.profile.savingsBalance).toBeNull();
    }
  });
});

describe('ahorro total en la copia', () => {
  it('ida y vuelta con el valor y su fecha', async () => {
    const profile = { ...data.profile, savingsBalance: 1_234_567, savingsBalanceDate: '2026-12-20' };
    const b = await buildBackup({ ...data, profile }, '0.10.0', '2026-12-20T10:00:00.000Z');
    expect(b.schemaVersion).toBe(9);
    const r = await checkBackup(JSON.stringify(b));
    expect(r.ok && r.data.profile).toMatchObject({ savingsBalance: 1_234_567, savingsBalanceDate: '2026-12-20' });
  });
  it('un valor no válido en la copia se descarta (queda sin indicar), no se inventa', () => {
    expect(normalizeProfile({ savingsBalance: -5 } as never).savingsBalance).toBeNull();
    expect(normalizeProfile({ savingsBalance: 10.5 } as never).savingsBalance).toBeNull();
    expect(normalizeProfile({ savingsBalance: 500, savingsBalanceDate: 'ayer' } as never)).toMatchObject({ savingsBalance: 500, savingsBalanceDate: null });
  });
});

describe('ahorro total: validación', () => {
  it('valores admitidos', () => {
    expect(savingsBalanceProblem(null)).toBeNull();
    expect(savingsBalanceProblem(-1)).toBe('savingsInvalid');
    expect(savingsBalanceProblem(MAX_SAVINGS_BALANCE + 1)).toBe('amountTooLarge');
  });
});

describe('estructura 5: fijos por confirmar y aportaciones vinculadas', () => {
  it('las copias antiguas llegan con los fijos sin meses omitidos', async () => {
    const r = await checkBackup(readFileSync('tests/fixtures/copia-estructura-3.json', 'utf8'));
    expect(r.ok && r.data.recurring[0].skipped).toEqual([]);
    expect(r.ok && r.data.recurring[0].generatedThrough).toBe('2026-12'); // lo apuntado solo sigue contando como hecho
  });
  it('ida y vuelta con goalId y meses omitidos; un goalId sin objetivo se desvincula', async () => {
    const goal = { id: 'g1', name: 'Viaje', icon: 'plane' as const, target: 150_000, saved: 0, targetDate: null, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z' };
    const contrib = tx('2026-12-10', 'gasto', 'aho', 'Objetivo', 200, { id: 'c1', goalId: 'g1' });
    const orphan = tx('2026-12-11', 'gasto', 'aho', 'Objetivo', 50, { id: 'c2', goalId: 'borrado' });
    const rule = { id: 'r1', type: 'gasto' as const, categoryId: 'nec' as const, subcategory: 'Alquiler', amount: 70_000, description: '', dayOfMonth: 5, startMonth: '2026-10', generatedThrough: null, skipped: ['2026-11'], active: true, createdAt: '' };
    const b = await buildBackup({ ...data, transactions: [contrib, orphan], goals: [goal], recurring: [rule] }, '0.11.0', '2026-12-20T10:00:00.000Z');
    const r = await checkBackup(JSON.stringify(b));
    if (!r.ok) throw new Error(r.error);
    expect(r.data.transactions.find((t) => t.id === 'c1')?.goalId).toBe('g1');
    expect(r.data.transactions.find((t) => t.id === 'c2')).not.toHaveProperty('goalId');
    expect(r.data.recurring[0].skipped).toEqual(['2026-11']);
  });
});
