// 0.13: importes con dos decimales, fijos que dejan de repetirse desde un mes, día 29-31 en
// meses cortos, confirmar sin duplicados y migración de la estructura 6 a la 7.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildBackup, checkBackup, migrate } from '../src/core/backup/format';
import { cleanAmountInput, parseAmount } from '../src/core/money';
import { pendingOccurrences, registeredIds, upcomingOccurrences } from '../src/core/monthPlan';
import { DEFAULT_PROFILE } from '../src/core/profile';
import { createRule, occurrenceDate, resumeRule, stopRuleFrom } from '../src/core/recurring';
import { AppDB, db, useDatabaseForTests } from '../src/data/db';
import { addRecurring, confirmRecurring, deleteConfirmedRecurring, resumeRecurring, stopRecurringFrom, unconfirmRecurring } from '../src/data/recurringRepo';
import { upcomingOccurrences as upcoming } from '../src/core/monthPlan';

describe('importes', () => {
  it.each([
    ['12,345', '12,34'], ['12.345', '12.34'], ['0,1', '0,1'], ['12,', '12,'], [',5', '0,5'], ['1,2,3', '1,23'], ['abc12x', '12'], ['1.2.3', '1.23'],
  ])('al escribir «%s» queda «%s»', (a, b) => expect(cleanAmountInput(a)).toBe(b));
  it.each([
    ['1.250,50 €', '1250,50'], ['1,250.50', '1250.50'], ['€ 40', '40'], ['1.250', '1250'], ['12,3456', '12,34'], ['1 234,5', '1234,5'], ['-30', '30'],
  ])('al pegar «%s» queda «%s»', (a, b) => expect(cleanAmountInput(a, true)).toBe(b));
  it('al guardar no se aceptan más de dos decimales', () => {
    expect(parseAmount('12,345')).toBeNull();
    expect(parseAmount('12,34')).toBe(1234);
    expect(parseAmount('12.3')).toBe(1230);
    expect(parseAmount(cleanAmountInput('1.250,50 €', true))).toBe(125050);
  });
});

const rule31 = createRule({ type: 'gasto', categoryId: 'nec', subcategory: 'Alquiler', amount: 70_000, date: '2026-10-31', description: 'Alquiler' }, 'r31', '2026-10-31T10:00:00Z');

describe('fijos', () => {
  it('se repite el día elegido aunque ya haya pasado; en meses cortos, el último día', () => {
    expect(rule31.dayOfMonth).toBe(31);
    expect(rule31.startMonth).toBe('2026-10');
    expect(occurrenceDate(rule31, '2026-11')).toBe('2026-11-30');
    expect(occurrenceDate(rule31, '2027-02')).toBe('2027-02-28');
    expect(occurrenceDate(rule31, '2028-02')).toBe('2028-02-29');
    expect(occurrenceDate(rule31, '2027-03')).toBe('2027-03-31'); // la recurrencia original no cambia
  });
  it('dejar de repetir desde un mes: los anteriores siguen pendientes y los siguientes desaparecen', () => {
    const stopped = stopRuleFrom(rule31, '2026-12');
    const months = pendingOccurrences(stopped, '2026-12-20', '2027-03', new Set()).map((o) => o.month);
    expect(months).toEqual(['2026-10', '2026-11']);
    expect(upcomingOccurrences([stopped], [], '2026-12-20').map((o) => o.month)).toEqual(['2026-10', '2026-11']);
    expect(stopRuleFrom(rule31, '2026-01').stopFrom).toBe('2026-10'); // nunca antes del inicio
    const back = resumeRule(stopped);
    expect(pendingOccurrences(back, '2026-12-20', '2027-01', registeredIds([])).map((o) => o.month)).toEqual(['2026-10', '2026-11', '2026-12', '2027-01']);
  });
  it('una copia de la estructura 6 pasa a la 7 sin fin en sus fijos', async () => {
    const { stopFrom: _drop, ...v6rule } = rule31;
    const data = { profile: DEFAULT_PROFILE, transactions: [], recurring: [v6rule], goals: [] };
    expect(migrate(data, 6).recurring?.[0].stopFrom).toBeNull();
    const b = await buildBackup({ ...data, recurring: [rule31] }, '0.13.0', '2026-12-22T10:00:00Z');
    expect(b.schemaVersion).toBe(9);
    const r = await checkBackup(JSON.stringify(b));
    if (!r.ok) throw new Error(r.error);
    expect(r.data.recurring[0]).toMatchObject({ id: 'r31', dayOfMonth: 31, stopFrom: null });
  });
});

describe('fijos en la base de datos', () => {
  let name = '';
  let n = 0;
  const now = new Date(2026, 11, 20, 12);
  beforeEach(() => {
    name = `v013-${n++}`;
    useDatabaseForTests(new AppDB(name));
  });
  afterEach(async () => {
    db().close();
    await AppDB.delete(name);
  });
  it('dos toques seguidos en el tick crean un solo movimiento', async () => {
    const r = await addRecurring({ type: 'ingreso', categoryId: 'ing', subcategory: 'Salario', amount: 150_000, date: '2027-01-05', description: 'Nómina' }, now);
    if (!r.ok) throw new Error();
    const [a, b] = await Promise.all([
      confirmRecurring(r.rule.id, '2027-01', { date: '2026-12-20', amount: 150_000 }, now),
      confirmRecurring(r.rule.id, '2027-01', { date: '2026-12-20', amount: 150_000 }, now),
    ]);
    expect([a.ok, b.ok].sort()).toEqual([false, true]);
    expect(await db().transactions.count()).toBe(1);
  });
  it('dejar de repetir y volver a repetir no toca lo confirmado', async () => {
    const r = await addRecurring({ type: 'gasto', categoryId: 'nec', subcategory: 'Alquiler', amount: 70_000, date: '2026-11-01', description: 'Alquiler' }, now);
    if (!r.ok) throw new Error();
    const before = await db().transactions.count();
    await stopRecurringFrom(r.rule.id, '2026-12');
    expect((await db().recurring.get(r.rule.id))?.stopFrom).toBe('2026-12');
    expect(await db().transactions.count()).toBe(before);
    await resumeRecurring(r.rule.id);
    expect((await db().recurring.get(r.rule.id))?.stopFrom).toBeNull();
    expect(await db().transactions.count()).toBe(before);
  });
});

describe('informe PDF: datos', () => {
  const t = (date: string, type: 'gasto' | 'ingreso', categoryId: string, subcategory: string, euros: number) => ({ id: `${date}-${categoryId}-${euros}`, date, type, categoryId, subcategory, amount: euros * 100, description: '', createdAt: `${date}T10:00:00Z` });
  const txs = [
    t('2026-11-01', 'ingreso', 'ing', 'Salario', 2000),
    t('2026-11-03', 'gasto', 'nec', 'Alquiler', 1300),
    t('2026-11-05', 'gasto', 'aho', 'Objetivo', 200),
    t('2026-12-01', 'ingreso', 'ing', 'Salario', 2200),
    t('2026-12-03', 'gasto', 'oci', 'Restaurantes', 100),
  ];
  const data = { profile: { ...DEFAULT_PROFILE, savingsBalance: 100_000 }, transactions: txs, recurring: [], goals: [] };
  const now = new Date(2026, 11, 20);
  it('mensual: gastos, ahorro, balance, saldo y comparativa con el mes anterior', async () => {
    const { monthReport } = await import('../src/core/report');
    const r = monthReport(data, 2026, 11, now);
    expect(r).toMatchObject({ income: 220_000, spent: 10_000, saved: 0, net: 210_000, balance: 100_000 + 50_000 + 210_000 });
    expect(r.comparison?.previous).toEqual({ income: 200_000, spent: 130_000, saved: 20_000, net: 50_000 });
    expect(r.evolution.map((p) => p.month)).toEqual([6, 7, 8, 9, 10, 11]);
    expect(r.evolution[5].balance).toBe(r.balance);
    expect(r.movements.map((m) => m.date)).toEqual(['2026-12-01', '2026-12-03']);
  });
  it('sin datos del periodo anterior no hay comparativa', async () => {
    const { monthReport, yearReport } = await import('../src/core/report');
    expect(monthReport(data, 2026, 10, now).comparison).toBeNull();
    expect(yearReport(data, 2026, now).comparison).toBeNull();
    expect(yearReport({ ...data, transactions: [] }, 2026, now)).toMatchObject({ count: 0, movements: [], byCategory: [] });
  });
  it('una sola categoría ocupa el 100 % de la dona', async () => {
    const { monthReport } = await import('../src/core/report');
    const r = monthReport(data, 2026, 11, now);
    expect(r.byCategory).toEqual([{ id: 'oci', amount: 10_000, share: 1 }]);
  });
});

describe('deshacer la confirmación de un fijo', () => {
  let name = '';
  let n = 100;
  const now = new Date(2026, 11, 20, 12);
  beforeEach(() => {
    name = `v0153-${n++}`;
    useDatabaseForTests(new AppDB(name));
  });
  afterEach(async () => {
    db().close();
    await AppDB.delete(name);
  });
  it('volver a próximos pagos: deja de contar y vuelve a estar pendiente; borrar lo quita del todo', async () => {
    const r = await addRecurring({ type: 'ingreso', categoryId: 'ing', subcategory: 'Salario', amount: 150_000, date: '2027-01-05', description: 'Nómina' }, now);
    if (!r.ok) throw new Error();
    const c = await confirmRecurring(r.rule.id, '2027-01', { date: '2026-12-20', amount: 150_000 }, now);
    if (!c.ok) throw new Error();
    const pend = async () => upcoming(await db().recurring.toArray(), await db().transactions.toArray(), '2026-12-20').map((o) => o.month);
    expect(await pend()).not.toContain('2027-01');
    await unconfirmRecurring(c.transaction.id);
    expect(await db().transactions.count()).toBe(0);
    expect(await pend()).toContain('2027-01');
    const c2 = await confirmRecurring(r.rule.id, '2027-01', { date: '2026-12-20', amount: 150_000 }, now);
    if (!c2.ok) throw new Error();
    await deleteConfirmedRecurring(c2.transaction.id);
    expect(await db().transactions.count()).toBe(0);
    expect(await pend()).not.toContain('2027-01');
    expect((await db().recurring.get(r.rule.id))?.skipped).toContain('2027-01');
  });
});
