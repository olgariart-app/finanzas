// Capa de datos con IndexedDB simulado. Cada test usa una base de datos nueva.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppDB, db, useDatabaseForTests } from '../src/data/db';
import { initDatabase } from '../src/data/bootstrap';
import { addTransaction, deleteAllTransactions, deleteSampleTransactions, deleteTransaction, restoreTransaction, updateTransaction } from '../src/data/transactionsRepo';
import { getProfile, updateProfile } from '../src/data/settingsRepo';
import { applyImport, exportBackup, previewImport, undoLastChange } from '../src/data/backupService';
import { dailySnapshot, MAX_SNAPSHOTS, takeSnapshot } from '../src/data/snapshots';

let n = 0;
let name = '';
const now = new Date(2026, 11, 20, 12);
const input = { type: 'gasto' as const, categoryId: 'oci' as const, subcategory: 'Restaurantes', amount: 2350, date: '2026-12-20', description: 'Cena' };

beforeEach(() => {
  name = `test-${n++}`;
  useDatabaseForTests(new AppDB(name));
});
afterEach(async () => {
  db().close();
  await AppDB.delete(name);
});

describe('primera vez', () => {
  it('carga los ejemplos una sola vez', async () => {
    await initDatabase(now);
    const count = await db().transactions.count();
    expect(count).toBeGreaterThan(100);
    await deleteSampleTransactions();
    await initDatabase(now);
    expect(await db().transactions.count()).toBe(0);
  });
  it('no toca una base de datos con movimientos propios', async () => {
    await addTransaction(input, now);
    await initDatabase(now);
    expect(await db().transactions.count()).toBe(1);
  });
});

describe('movimientos', () => {
  it('siguen ahí al cerrar y volver a abrir la base de datos', async () => {
    const r = await addTransaction(input, now);
    expect(r.ok).toBe(true);
    db().close();
    useDatabaseForTests(new AppDB(name));
    expect(await db().transactions.toArray()).toEqual([r.ok && r.transaction]);
  });
  it('no guarda movimientos inválidos', async () => {
    const r = await addTransaction({ ...input, amount: null }, now);
    expect(r.ok).toBe(false);
    expect(await db().transactions.count()).toBe(0);
  });
  it('editar conserva id, fecha de creación y marca de ejemplo', async () => {
    const r = await addTransaction(input, now);
    if (!r.ok) throw new Error();
    const u = await updateTransaction(r.transaction.id, { ...input, amount: 5000 });
    expect(u.ok && u.transaction).toMatchObject({ id: r.transaction.id, createdAt: r.transaction.createdAt, amount: 5000 });
  });
  it('borrar y deshacer', async () => {
    const r = await addTransaction(input, now);
    if (!r.ok) throw new Error();
    const removed = await deleteTransaction(r.transaction.id);
    expect(await db().transactions.count()).toBe(0);
    await restoreTransaction(removed!);
    expect(await db().transactions.get(r.transaction.id)).toEqual(r.transaction);
  });
  it('borrar ejemplos no toca los movimientos propios', async () => {
    await initDatabase(now);
    await addTransaction(input, now);
    await deleteSampleTransactions();
    const left = await db().transactions.toArray();
    expect(left).toHaveLength(1);
    expect(left[0].description).toBe('Cena');
  });
});

describe('perfil', () => {
  it('se guarda y se completa', async () => {
    await updateProfile({ name: 'Olga' });
    expect(await getProfile()).toMatchObject({ name: 'Olga', monthlyIncome: 165_000 });
  });
});

describe('copias y deshacer', () => {
  it('exportar e importar en otra base de datos deja los mismos datos', async () => {
    await initDatabase(now);
    await updateProfile({ name: 'Olga' });
    const before = await db().transactions.orderBy('id').toArray();
    const { text } = await exportBackup(now);
    db().close();
    useDatabaseForTests(new AppDB(`${name}-b`));
    const p = await previewImport(text);
    if (!p.ok) throw new Error(p.error);
    await applyImport(p, now);
    expect(await db().transactions.orderBy('id').toArray()).toEqual(before);
    expect((await getProfile()).name).toBe('Olga');
    db().close();
    await AppDB.delete(`${name}-b`);
    useDatabaseForTests(new AppDB(name));
  });
  it('importar una copia de la primera versión y deshacerlo', async () => {
    await addTransaction(input, now);
    const legacy = JSON.stringify({ v: 1, profile: { name: 'Olga', income: 1700, goal: 5000, pct: { nec: 50, oci: 20, for: 10, sal: 0, aho: 10, inv: 10 } }, tx: [{ id: 'a1', date: '2026-11-02', type: 'gasto', cat: 'nec', sub: 'Alquiler', amount: 400 }] });
    const p = await previewImport(legacy);
    if (!p.ok) throw new Error(p.error);
    await applyImport(p, now);
    expect(await db().transactions.toArray()).toMatchObject([{ id: 'v1-a1', amount: 40_000 }]);
    expect((await getProfile()).allocation.nec).toBe(50);
    expect(await undoLastChange(now)).toBe(true);
    expect(await db().transactions.toArray()).toMatchObject([{ description: 'Cena' }]);
  });
  it('una copia dañada no toca nada', async () => {
    await addTransaction(input, now);
    expect((await previewImport('{"format":"finanzas-backup"}')).ok).toBe(false);
    expect(await db().transactions.count()).toBe(1);
  });
  it('borrar todo se puede deshacer', async () => {
    await addTransaction(input, now);
    await deleteAllTransactions();
    expect(await db().transactions.count()).toBe(0);
    await undoLastChange(now);
    expect(await db().transactions.count()).toBe(1);
  });
  it('instantánea diaria: una al día y máximo de instantáneas', async () => {
    await addTransaction(input, now);
    expect(await dailySnapshot(now)).toBe(true);
    expect(await dailySnapshot(now)).toBe(false);
    for (let i = 0; i < MAX_SNAPSHOTS + 3; i++) await takeSnapshot('antes-de-borrar', now);
    expect(await db().snapshots.count()).toBe(MAX_SNAPSHOTS);
  });
});

import Dexie from 'dexie';
import { addRecurring, confirmRecurring, skipRecurring, stopRecurring, undoConfirmRecurring, unskipRecurring } from '../src/data/recurringRepo';
import { upcomingOccurrences } from '../src/core/monthPlan';
import { readAppData } from '../src/data/snapshots';

describe('ingresos y gastos fijos', () => {
  const salary = { type: 'ingreso' as const, categoryId: 'ing' as const, subcategory: 'Salario', amount: 165_000, date: '2026-10-28', description: 'Nómina' };
  const pendingMonths = async () => upcomingOccurrences(await db().recurring.toArray(), await db().transactions.toArray(), '2026-12-20').map((o) => o.month);
  it('al crearlo apunta solo el mes que se está registrando; el resto queda pendiente', async () => {
    const r = await addRecurring(salary, now); // hoy: 20 de diciembre
    expect(r.ok && r.registered).toBe(1);
    expect((await db().transactions.toArray()).map((t) => t.date)).toEqual(['2026-10-28']);
    expect(await pendingMonths()).toEqual(['2026-11', '2026-12', '2027-01']);
  });
  it('con fecha futura solo queda la previsión', async () => {
    const r = await addRecurring({ ...salary, date: '2026-12-28' }, now);
    expect(r.ok && r.registered).toBe(0);
    expect(await db().transactions.count()).toBe(0);
  });
  it('confirmar: crea el movimiento real una sola vez, con la fecha y el importe elegidos', async () => {
    const r = await addRecurring(salary, now);
    if (!r.ok) throw new Error();
    const c = await confirmRecurring(r.rule.id, '2026-11', { date: '2026-11-30', amount: 170_000 }, now);
    expect(c.ok && c.transaction).toMatchObject({ id: `fijo:${r.rule.id}:2026-11`, date: '2026-11-30', amount: 170_000, recurringId: r.rule.id });
    expect(await confirmRecurring(r.rule.id, '2026-11', { date: '2026-11-30', amount: 170_000 }, now)).toEqual({ ok: false, error: 'notPending' });
    expect(await pendingMonths()).toEqual(['2026-12', '2027-01']);
    if (c.ok) await undoConfirmRecurring(c.transaction.id);
    expect(await pendingMonths()).toEqual(['2026-11', '2026-12', '2027-01']);
  });
  it('no se confirma con fecha futura ni un mes que aún no ha llegado', async () => {
    const r = await addRecurring(salary, now);
    if (!r.ok) throw new Error();
    expect(await confirmRecurring(r.rule.id, '2026-12', { date: '2026-12-28', amount: 165_000 }, now)).toEqual({ ok: false, error: 'futureDate' });
    expect(await confirmRecurring(r.rule.id, '2027-02', { date: '2026-12-20', amount: 165_000 }, now)).toEqual({ ok: false, error: 'futureMonth' });
    expect((await confirmRecurring(r.rule.id, '2026-12', { date: '2026-12-20', amount: 165_000 }, now)).ok).toBe(true); // adelantado a hoy
  });
  it('omitir un mes y deshacerlo', async () => {
    const r = await addRecurring(salary, now);
    if (!r.ok) throw new Error();
    await skipRecurring(r.rule.id, '2026-11');
    expect(await pendingMonths()).toEqual(['2026-12', '2027-01']);
    expect(await db().transactions.count()).toBe(1);
    await unskipRecurring(r.rule.id, '2026-11');
    expect(await pendingMonths()).toEqual(['2026-11', '2026-12', '2027-01']);
  });
  it('parar: ya no hay pendientes y lo anterior se queda', async () => {
    const r = await addRecurring(salary, now);
    if (!r.ok) throw new Error();
    await stopRecurring(r.rule.id);
    expect(await pendingMonths()).toEqual([]);
    expect(await db().transactions.count()).toBe(1);
  });
  it('los fijos de antes de la 0.11 (apuntados solos) no vuelven a quedar pendientes', async () => {
    await db().recurring.put({ id: 'old', type: 'gasto', categoryId: 'nec', subcategory: 'Alquiler', amount: 70_000, description: 'Alquiler', dayOfMonth: 5, startMonth: '2026-09', generatedThrough: '2026-12', active: true, createdAt: '' });
    expect(await pendingMonths()).toEqual(['2027-01']);
  });
  it('las reglas van en la copia y vuelven al restaurar', async () => {
    await addRecurring(salary, now);
    const { text } = await exportBackup(now);
    await deleteAllTransactions();
    await db().recurring.clear();
    const p = await previewImport(text);
    if (!p.ok) throw new Error(p.error);
    expect(p.summary.recurring).toBe(1);
    await applyImport(p, now);
    const d = await readAppData();
    expect(d.recurring).toHaveLength(1);
    expect(d.transactions).toHaveLength(1);
  });
});

describe('subcategorías propias', () => {
  it('se añaden, se usan y se quitan sin tocar los movimientos (se pueden reasignar)', async () => {
    const { addSubcategoryTo, applyCategoryChange } = await import('../src/data/settingsRepo');
    const { deleteSubcategory } = await import('../src/core/categoryEdit');
    expect(await addSubcategoryTo('oci', ' Conciertos ', (k) => k)).toEqual({ ok: true, key: 'Conciertos' });
    expect((await addSubcategoryTo('oci', 'conciertos', (k) => k)).ok).toBe(false);
    const r = await addTransaction({ ...input, subcategory: 'Conciertos' }, now);
    expect(r.ok).toBe(true);
    const cats = (await getProfile()).categories;
    const d = deleteSubcategory(cats, 'oci', 'Conciertos');
    if (!d.ok) throw new Error();
    await applyCategoryChange({ categories: d.categories, from: { categoryId: 'oci', subcategory: 'Conciertos' }, target: null }, now);
    expect((await getProfile()).categories.find((c) => c.id === 'oci')!.subcategories.map((s) => s.key)).not.toContain('Conciertos');
    expect((await db().transactions.toArray())[0].subcategory).toBe('Conciertos'); // se queda como estaba
    // Se puede editar el movimiento aunque su subcategoría ya no esté en la lista.
    if (r.ok) expect((await updateTransaction(r.transaction.id, { ...input, subcategory: 'Conciertos', amount: 999 }, now)).ok).toBe(true);
  });
});

describe('actualizar la base de datos de la versión 1 a la 2', () => {
  it('conserva movimientos y perfil y añade lo nuevo', async () => {
    db().close();
    await AppDB.delete(name);
    const old = new Dexie(name);
    old.version(1).stores({ transactions: 'id, date, type, categoryId', settings: 'key', meta: 'key', snapshots: '++id, createdAt, reason' });
    await old.table('transactions').add({ id: 'x', date: '2026-11-02', type: 'gasto', categoryId: 'nec', subcategory: 'Alquiler', amount: 40_000, description: '', createdAt: '2026-11-02T08:00:00.000Z' });
    await old.table('settings').put({ key: 'profile', value: { name: 'Olga', monthlyIncome: 170_000, annualSavingsGoal: 500_000, allocation: { nec: 40, oci: 20, for: 10, sal: 10, aho: 10, inv: 10 } } });
    old.close();
    useDatabaseForTests(new AppDB(name));
    const d = await readAppData();
    expect(d.transactions).toHaveLength(1);
    expect(d.recurring).toEqual([]);
    expect(d.profile).toMatchObject({ name: 'Olga', monthlyIncome: 170_000 });
    expect((await db().settings.get('profile'))!.value.categories.length).toBe(7);
  });
});

import { addGoal, contributeToGoal, deleteGoal, restoreGoal, updateGoal } from '../src/data/goalsRepo';

describe('objetivos de ahorro (datos)', () => {
  const g = { name: 'Viaje', icon: 'plane' as const, target: 150_000, saved: 0, targetDate: null };
  it('se guardan y se editan; lo que ya tenía no crea movimientos', async () => {
    await addTransaction(input, now);
    const r = await addGoal(g, now);
    if (!r.ok) throw new Error();
    await updateGoal(r.goal.id, { ...g, name: 'Viaje a Japón', saved: 25_000 }, now);
    db().close();
    useDatabaseForTests(new AppDB(name));
    const d = await readAppData();
    expect(d.goals).toMatchObject([{ name: 'Viaje a Japón', saved: 25_000, target: 150_000 }]);
    expect(d.transactions).toHaveLength(1);
  });
  it('aportar desde el objetivo y desde el botón + es la misma operación: un movimiento vinculado', async () => {
    const { withContributions } = await import('../src/core/goals');
    const { summarize } = await import('../src/core/stats');
    const { DEFAULT_PROFILE } = await import('../src/core/profile');
    const r = await addGoal({ ...g, saved: 10_000 }, now);
    if (!r.ok) throw new Error();
    const a = await contributeToGoal(r.goal.id, { mode: 'add', amount: 20_000, date: '2026-12-10' }, now);
    expect(a.ok && a.transaction).toMatchObject({ type: 'gasto', categoryId: 'aho', subcategory: 'Objetivo', goalId: r.goal.id, amount: 20_000, date: '2026-12-10' });
    const b = await addTransaction({ type: 'gasto', categoryId: 'aho', subcategory: 'Objetivo', amount: 5_000, date: '2026-11-15', description: '', goalId: r.goal.id }, now);
    expect(b.ok).toBe(true);
    const txs = await db().transactions.toArray();
    expect(txs).toHaveLength(2);
    expect(withContributions(await db().goals.toArray(), txs)[0].saved).toBe(35_000); // 10 000 + 20 000 + 5 000
    expect(summarize(txs, DEFAULT_PROFILE, { year: 2026, month: 11 }, now).setAside).toBe(20_000); // cuenta una vez, en su mes
    // Editar el movimiento actualiza el objetivo; borrarlo, también.
    if (!a.ok) return;
    await updateTransaction(a.transaction.id, { type: 'gasto', categoryId: 'aho', subcategory: 'Objetivo', amount: 30_000, date: '2026-12-10', description: '' }, now);
    expect((await db().transactions.get(a.transaction.id))?.goalId).toBe(r.goal.id); // se mantiene sin indicarlo
    expect(withContributions(await db().goals.toArray(), await db().transactions.toArray())[0].saved).toBe(45_000);
    await deleteTransaction(a.transaction.id);
    expect(withContributions(await db().goals.toArray(), await db().transactions.toArray())[0].saved).toBe(15_000);
  });
  it('retirar: ingreso «Ahorros» vinculado, sin pasar de lo ahorrado', async () => {
    const r = await addGoal({ ...g, saved: 10_000 }, now);
    if (!r.ok) throw new Error();
    expect(await contributeToGoal(r.goal.id, { mode: 'withdraw', amount: 15_000, date: '2026-12-20' }, now)).toEqual({ ok: false, errors: { amount: 'withdrawTooLarge' } });
    const w = await contributeToGoal(r.goal.id, { mode: 'withdraw', amount: 4_000, date: '2026-12-20' }, now);
    expect(w.ok && w.transaction).toMatchObject({ type: 'ingreso', categoryId: 'ing', subcategory: 'Ahorros', goalId: r.goal.id });
  });
  it('reglas: sin objetivo inexistente, ni objetivo en otra categoría, ni fechas futuras', async () => {
    const r = await addGoal(g, now);
    if (!r.ok) throw new Error();
    const base = { type: 'gasto' as const, categoryId: 'aho' as const, subcategory: 'Objetivo', amount: 1_000, date: '2026-12-20', description: '' };
    expect(await addTransaction({ ...base, goalId: 'no-existe' }, now)).toMatchObject({ ok: false, errors: { goalId: 'goalNotFound' } });
    expect(await addTransaction({ ...base, subcategory: 'Hucha', goalId: r.goal.id }, now)).toMatchObject({ ok: false, errors: { goalId: 'goalNotAllowed' } });
    expect(await addTransaction({ ...base, date: '2026-12-21' }, now)).toMatchObject({ ok: false, errors: { date: 'futureDate' } });
  });
  it('eliminar un objetivo borra también sus aportaciones (y solo esas); deshacer lo devuelve todo', async () => {
    const r = await addGoal(g, now);
    if (!r.ok) throw new Error();
    const a = await contributeToGoal(r.goal.id, { mode: 'add', amount: 20_000, date: '2026-11-10' }, now);
    const other = await addTransaction(input, now);
    if (!a.ok || !other.ok) throw new Error();
    const removed = await deleteGoal(r.goal.id);
    expect(await db().goals.count()).toBe(0);
    expect(await db().transactions.get(a.transaction.id)).toBeUndefined();
    expect(await db().transactions.get(other.transaction.id)).toBeDefined();
    await restoreGoal(removed!);
    expect(await db().goals.get(r.goal.id)).toEqual(r.goal);
    expect((await db().transactions.get(a.transaction.id))?.goalId).toBe(r.goal.id);
  });
  it('finalizar conserva el objetivo y todo su historial', async () => {
    const { finishGoal, reopenGoal } = await import('../src/data/goalsRepo');
    const r = await addGoal(g, now);
    if (!r.ok) throw new Error();
    const a = await contributeToGoal(r.goal.id, { mode: 'add', amount: 20_000, date: '2026-11-10' }, now);
    await finishGoal(r.goal.id, now);
    expect((await db().goals.get(r.goal.id))?.finishedAt).toBe('2026-12-20');
    expect(a.ok && (await db().transactions.get(a.transaction.id))?.goalId).toBe(r.goal.id);
    await reopenGoal(r.goal.id, now);
    expect((await db().goals.get(r.goal.id))?.finishedAt).toBeNull();
  });
  it('inválido no se guarda', async () => {
    expect((await addGoal({ ...g, target: null }, now)).ok).toBe(false);
    expect(await db().goals.count()).toBe(0);
  });
  it('van en la copia de seguridad', async () => {
    await addGoal(g, now);
    const { text } = await exportBackup(now);
    await db().goals.clear();
    const p = await previewImport(text);
    if (!p.ok) throw new Error(p.error);
    await applyImport(p, now);
    expect(await db().goals.count()).toBe(1);
  });
});

describe('actualizar la base de datos de la versión 2 a la 3', () => {
  it('conserva movimientos, fijos y perfil y añade la tabla de objetivos', async () => {
    db().close();
    await AppDB.delete(name);
    const old = new Dexie(name);
    old.version(2).stores({ transactions: 'id, date, type, categoryId', settings: 'key', meta: 'key', snapshots: '++id, createdAt, reason', recurring: 'id' });
    await old.table('transactions').add({ id: 'x', date: '2026-11-02', type: 'gasto', categoryId: 'nec', subcategory: 'Alquiler', amount: 40_000, description: '', createdAt: '2026-11-02T08:00:00.000Z' });
    await old.table('recurring').add({ id: 'r', type: 'ingreso', categoryId: 'ing', subcategory: 'Salario', amount: 1, description: '', dayOfMonth: 1, startMonth: '2026-11', generatedThrough: '2026-11', active: true, createdAt: 'x' });
    await old.table('settings').put({ key: 'profile', value: { name: 'Olga', monthlyIncome: 170_000, annualSavingsGoal: 500_000, allocation: { nec: 40, oci: 20, for: 10, sal: 10, aho: 10, inv: 10 }, customSubcategories: { oci: ['Teatro'] } } });
    old.close();
    useDatabaseForTests(new AppDB(name));
    const d = await readAppData();
    expect(d.transactions).toHaveLength(1);
    expect(d.recurring).toHaveLength(1);
    expect(d.goals).toEqual([]);
    expect(d.profile.categories.find((c) => c.id === 'oci')!.subcategories.map((s) => s.key)).toContain('Teatro');
  });
});

describe('ahorro total y migración de la base de datos', () => {
  it('una base de datos de la versión 3 pasa a la 5 sin perder nada: ahorro sin indicar y fijos sin meses omitidos', async () => {
    const Dexie = (await import('dexie')).default;
    const old = new Dexie(name);
    old.version(1).stores({ transactions: 'id, date, type, categoryId', settings: 'key', meta: 'key', snapshots: '++id, createdAt, reason' });
    old.version(2).stores({ recurring: 'id' });
    old.version(3).stores({ goals: 'id' });
    await old.open();
    const profile = { name: 'Olga', monthlyIncome: 1, annualSavingsGoal: 2, allocation: { nec: 50, oci: 15, for: 5, sal: 5, aho: 15, inv: 10 }, customSubcategories: { oci: ['Conciertos'] } };
    await old.table('settings').put({ key: 'profile', value: profile });
    await old.table('transactions').put({ id: 'x', date: '2026-12-01', type: 'gasto', categoryId: 'oci', subcategory: 'Conciertos', amount: 100, description: '', createdAt: '2026-12-01T00:00:00Z' });
    await old.table('goals').put({ id: 'g', name: 'Viaje', icon: 'plane', target: 100, saved: 5, targetDate: null, createdAt: '', updatedAt: '' });
    await old.table('recurring').put({ id: 'r', type: 'gasto', categoryId: 'nec', subcategory: 'Alquiler', amount: 100, description: '', dayOfMonth: 1, startMonth: '2026-10', generatedThrough: '2026-12', active: true, createdAt: '' });
    old.close();
    useDatabaseForTests(new AppDB(name));
    await db().open();
    expect(db().verno).toBe(9);
    expect((await db().recurring.get('r'))?.skipped).toEqual([]);
    const row = await db().settings.get('profile');
    expect(row?.value).toMatchObject({ name: 'Olga', savingsBalance: null, savingsBalanceDate: null, monthStartDay: 1, currency: 'EUR', avatar: null });
    expect(row?.value.categories.find((c) => c.id === 'oci')?.subcategories.map((s) => s.key)).toContain('Conciertos');
    expect(row?.value.categories.find((c) => c.id === 'nec')?.subcategories.map((s) => s.key)).toEqual(expect.arrayContaining(['Ropa', 'Mascota']));
    expect(row?.value).not.toHaveProperty('customSubcategories');
    expect((await db().goals.get('g'))?.finishedAt).toBeNull();
    expect((await db().recurring.get('r'))?.changes).toEqual([]);
    expect((await db().recurring.get('r'))?.stopFrom).toBeNull();
    expect(await db().transactions.count()).toBe(1);
    expect(await db().goals.count()).toBe(1);
  });
  it('guardar, validar y quitar el ahorro total', async () => {
    const { setSavingsBalance } = await import('../src/data/settingsRepo');
    expect(await setSavingsBalance(1_250_000, now)).toEqual({ ok: true });
    expect(await getProfile()).toMatchObject({ savingsBalance: 1_250_000, savingsBalanceDate: '2026-12-20' });
    expect(await setSavingsBalance(-3, now)).toEqual({ ok: false, error: 'savingsInvalid' });
    expect((await getProfile()).savingsBalance).toBe(1_250_000);
    await setSavingsBalance(null, now);
    expect(await getProfile()).toMatchObject({ savingsBalance: null, savingsBalanceDate: null });
  });
});
