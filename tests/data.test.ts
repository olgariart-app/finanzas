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
import { addRecurring, catchUpRecurring, stopRecurring } from '../src/data/recurringRepo';
import { addCustomSubcategory, removeCustomSubcategory } from '../src/data/settingsRepo';
import { readAppData } from '../src/data/snapshots';

describe('ingresos y gastos fijos', () => {
  const salary = { type: 'ingreso' as const, categoryId: 'ing' as const, subcategory: 'Salario', amount: 165_000, date: '2026-10-28', description: 'Nómina' };
  it('al crearlo registra los meses ya pasados', async () => {
    const r = await addRecurring(salary, now); // hoy: 20 de diciembre
    expect(r.ok && r.registered).toBe(2); // octubre y noviembre (el 28 de diciembre aún no ha llegado)
    expect((await db().transactions.toArray()).map((t) => t.date).sort()).toEqual(['2026-10-28', '2026-11-28']);
  });
  it('al abrir otro día registra lo que falta, sin duplicar', async () => {
    await addRecurring(salary, now);
    expect(await catchUpRecurring(new Date(2026, 11, 28, 9))).toBe(1);
    expect(await catchUpRecurring(new Date(2026, 11, 29, 9))).toBe(0);
    expect(await db().transactions.count()).toBe(3);
  });
  it('un mes borrado no vuelve a aparecer', async () => {
    await addRecurring(salary, now);
    await deleteTransaction('fijo:' + (await db().recurring.toArray())[0].id + ':2026-11');
    await catchUpRecurring(new Date(2026, 11, 21));
    expect(await db().transactions.count()).toBe(1);
  });
  it('parar: no registra más, lo anterior se queda', async () => {
    const r = await addRecurring(salary, now);
    if (!r.ok) throw new Error();
    await stopRecurring(r.rule.id);
    await catchUpRecurring(new Date(2027, 2, 30));
    expect(await db().transactions.count()).toBe(2);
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
    expect(d.transactions).toHaveLength(2);
  });
});

describe('subcategorías propias', () => {
  it('se añaden, se usan y se quitan sin tocar los movimientos', async () => {
    expect(await addCustomSubcategory('oci', ' Conciertos ')).toEqual({ ok: true, name: 'Conciertos' });
    expect((await addCustomSubcategory('oci', 'conciertos')).ok).toBe(false);
    const r = await addTransaction({ ...input, subcategory: 'Conciertos' }, now);
    expect(r.ok).toBe(true);
    await removeCustomSubcategory('oci', 'Conciertos');
    expect((await getProfile()).customSubcategories.oci ?? []).toEqual([]);
    expect(await db().transactions.count()).toBe(1);
    // Se puede editar el movimiento aunque su subcategoría ya no esté en la lista.
    if (r.ok) expect((await updateTransaction(r.transaction.id, { ...input, subcategory: 'Conciertos', amount: 999 })).ok).toBe(true);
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
    expect((await db().settings.get('profile'))!.value.customSubcategories).toEqual({});
  });
});

import { addGoal, contributeToGoal, deleteGoal, restoreGoal, updateGoal } from '../src/data/goalsRepo';

describe('objetivos de ahorro (datos)', () => {
  const g = { name: 'Viaje', icon: 'plane' as const, target: 150_000, saved: 0, targetDate: null };
  it('se guardan, se editan, se aporta y no tocan los movimientos', async () => {
    await addTransaction(input, now);
    const r = await addGoal(g, now);
    if (!r.ok) throw new Error();
    await contributeToGoal(r.goal.id, 20_000, now);
    await updateGoal(r.goal.id, { ...g, name: 'Viaje a Japón', saved: 25_000 }, now);
    db().close();
    useDatabaseForTests(new AppDB(name));
    const d = await readAppData();
    expect(d.goals).toMatchObject([{ name: 'Viaje a Japón', saved: 25_000, target: 150_000 }]);
    expect(d.transactions).toHaveLength(1);
  });
  it('borrar y deshacer', async () => {
    const r = await addGoal(g, now);
    if (!r.ok) throw new Error();
    const removed = await deleteGoal(r.goal.id);
    expect(await db().goals.count()).toBe(0);
    await restoreGoal(removed!);
    expect(await db().goals.get(r.goal.id)).toEqual(r.goal);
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
    expect(d.profile.customSubcategories).toEqual({ oci: ['Teatro'] });
  });
});

describe('marcar un fijo como pagado', () => {
  it('registra una sola vez, no se duplica al volver a abrir y se puede deshacer', async () => {
    const { addRecurring, catchUpRecurring, confirmRecurring, undoConfirmRecurring } = await import('../src/data/recurringRepo');
    const r = await addRecurring({ type: 'gasto', categoryId: 'nec', subcategory: 'Alquiler', amount: 70_000, date: '2026-11-25', description: 'Alquiler' }, now);
    if (!r.ok) throw new Error('no se creó');
    expect(await db().transactions.count()).toBe(1); // noviembre
    const c = await confirmRecurring(r.rule.id, now);
    expect(c.ok).toBe(true);
    expect((await confirmRecurring(r.rule.id, now)).ok).toBe(false); // segundo toque: nada
    await catchUpRecurring(new Date(2026, 11, 28)); // llega el día 25
    const ids = (await db().transactions.toArray()).map((t) => t.id).sort();
    expect(ids).toEqual([`fijo:${r.rule.id}:2026-11`, `fijo:${r.rule.id}:2026-12`]);
    expect((await db().transactions.get(`fijo:${r.rule.id}:2026-12`))?.date).toBe('2026-12-20');
    if (!c.ok) return;
    await undoConfirmRecurring(c.transaction.id, c.previous);
    expect(await db().transactions.count()).toBe(1);
    expect((await db().recurring.get(r.rule.id))?.generatedThrough).toBe('2026-11');
  });
});

describe('ahorro total y migración de la base de datos', () => {
  it('una base de datos de la versión 3 pasa a la 4 sin perder nada y con el ahorro sin indicar', async () => {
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
    old.close();
    useDatabaseForTests(new AppDB(name));
    await db().open();
    expect(db().verno).toBe(4);
    const row = await db().settings.get('profile');
    expect(row?.value).toEqual({ ...profile, savingsBalance: null, savingsBalanceDate: null });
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
