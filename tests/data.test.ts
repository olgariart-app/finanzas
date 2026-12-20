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
