// 0.14: fijos arrastrados (decisión 51). Un pendiente de un mes anterior sigue pendiente, sale
// aparte en Inicio, sus gastos restan de «Libre para gastar» (los ingresos no suman) y, al
// confirmarlo, cuenta en su mes original y queda marcado como confirmado más tarde.
import { describe, expect, it } from 'vitest';
import { confirmOccurrence, homeOccurrences, monthPlan, suggestedDate } from '../src/core/monthPlan';
import { DEFAULT_PROFILE } from '../src/core/profile';
import { createRule } from '../src/core/recurring';
import { migrate, transactionProblem } from '../src/core/backup/format';

const rent = createRule({ type: 'gasto', categoryId: 'nec', subcategory: 'Alquiler', amount: 80_000, date: '2026-12-01', description: 'Alquiler' }, 'rent', '2026-11-30T10:00:00Z');
const salary = createRule({ type: 'ingreso', categoryId: 'ing', subcategory: 'Salario', amount: 200_000, date: '2026-12-28', description: 'Nómina' }, 'sal', '2026-11-30T10:00:00Z');
const today = '2027-01-10';

describe('fijos arrastrados', () => {
  it('Inicio: los de este mes y, aparte, los arrastrados; los del mes siguiente no', () => {
    const { carried, current } = homeOccurrences([rent, salary], [], today, 1);
    expect(carried.map((o) => `${o.rule.id}:${o.month}`)).toEqual(['rent:2026-12', 'sal:2026-12']);
    expect(current.map((o) => `${o.rule.id}:${o.month}`)).toEqual(['rent:2027-01', 'sal:2027-01']);
  });
  it('la recurrencia sigue aunque haya meses anteriores sin confirmar', () => {
    const { current } = homeOccurrences([rent], [], '2027-03-02', 1);
    expect(current.map((o) => o.month)).toEqual(['2027-03']);
    expect(homeOccurrences([rent], [], '2027-03-02', 1).carried.map((o) => o.month)).toEqual(['2026-12', '2027-01', '2027-02']);
  });
  it('los gastos arrastrados restan de «Libre para gastar»; los ingresos arrastrados solo se informan', () => {
    const p = monthPlan([], [rent, salary], DEFAULT_PROFILE, today);
    expect(p.overdueFixed).toBe(80_000);
    expect(p.overdueIncome).toBe(200_000);
    expect(p.pendingFixed).toBe(80_000);
    expect(p.expectedIncome).toBe(200_000);
    expect(p.margin).toBe(200_000 - 80_000 - 80_000);
  });
  it('al confirmar un arrastrado cuenta en su mes (fecha prevista) y queda marcado', () => {
    const { carried } = homeOccurrences([rent], [], today, 1);
    const o = carried[0];
    expect(suggestedDate(o, today)).toBe('2026-12-01');
    const r = confirmOccurrence(rent, '2026-12', [], { date: suggestedDate(o, today), amount: 80_000 }, today, '2027-01-10T09:00:00Z');
    expect(r).toMatchObject({ ok: true, transaction: { id: 'fijo:rent:2026-12', date: '2026-12-01', confirmedLate: '2027-01-10' } });
    if (!r.ok) return;
    // Ya no está pendiente ni resta, y no se puede confirmar dos veces.
    expect(homeOccurrences([rent], [r.transaction], today, 1).carried).toEqual([]);
    expect(monthPlan([r.transaction], [rent], DEFAULT_PROFILE, today).overdueFixed).toBe(0);
    expect(confirmOccurrence(rent, '2026-12', [r.transaction], { date: '2026-12-01', amount: 80_000 }, today, '')).toEqual({ ok: false, error: 'notPending' });
  });
  it('confirmar en su propio mes no lo marca como tardío', () => {
    const r = confirmOccurrence(rent, '2027-01', [], { date: '2027-01-01', amount: 80_000 }, today, '');
    expect(r.ok && r.transaction.confirmedLate).toBeUndefined();
  });
  it('copias: la estructura 7 pasa a la 8 sin cambios y se valida la marca', () => {
    const d = { profile: DEFAULT_PROFILE, transactions: [], recurring: [], goals: [] };
    expect(migrate(d, 7)).toEqual(d);
    const tx = { id: 'a', date: '2026-12-01', type: 'gasto' as const, categoryId: 'nec', subcategory: 'Alquiler', amount: 1, description: '', createdAt: '' };
    expect(transactionProblem({ ...tx, confirmedLate: '2027-01-10' })).toBeNull();
    expect(transactionProblem({ ...tx, confirmedLate: 'ayer' })).not.toBeNull();
  });
});
