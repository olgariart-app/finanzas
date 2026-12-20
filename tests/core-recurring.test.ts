import { describe, expect, it } from 'vitest';
import { addMonths, catchUp, createRule, dueMonths, occurrenceDate } from '../src/core/recurring';
import { customSubcategoryProblem, subcategoriesOf } from '../src/core/categories';
import { validateTransaction } from '../src/core/transactions';
import type { RecurringRule } from '../src/core/types';

const salary = createRule({ type: 'ingreso', categoryId: 'ing', subcategory: 'Salario', amount: 165_000, date: '2026-09-28', description: 'Nómina' }, 'r1', '2026-09-28T10:00:00Z');

describe('ingresos y gastos fijos', () => {
  it('la regla toma el día y el mes de la fecha elegida', () => {
    expect(salary).toMatchObject({ dayOfMonth: 28, startMonth: '2026-09', generatedThrough: null, active: true });
  });
  it('meses pendientes hasta hoy, sin el de este mes si aún no ha llegado el día', () => {
    expect(dueMonths(salary, '2026-12-20')).toEqual(['2026-09', '2026-10', '2026-11']);
    expect(dueMonths(salary, '2026-12-28')).toEqual(['2026-09', '2026-10', '2026-11', '2026-12']);
  });
  it('un día 31 cae el último día en los meses cortos', () => {
    expect(occurrenceDate({ dayOfMonth: 31 }, '2026-02')).toBe('2026-02-28');
    expect(occurrenceDate({ dayOfMonth: 31 }, '2028-02')).toBe('2028-02-29');
  });
  it('ponerse al día registra cada mes una vez con id fijo y avanza la marca', () => {
    const r1 = catchUp(salary, '2026-11-30');
    expect(r1.transactions.map((t) => t.id)).toEqual(['fijo:r1:2026-09', 'fijo:r1:2026-10', 'fijo:r1:2026-11']);
    expect(r1.transactions[0]).toMatchObject({ date: '2026-09-28', amount: 165_000, recurringId: 'r1', type: 'ingreso' });
    expect(r1.rule.generatedThrough).toBe('2026-11');
    expect(catchUp(r1.rule, '2026-12-01').transactions).toEqual([]); // nada nuevo: no se repite
    expect(catchUp(r1.rule, '2026-12-28').transactions.map((t) => t.date)).toEqual(['2026-12-28']);
  });
  it('una regla parada no registra nada', () => {
    const stopped: RecurringRule = { ...salary, active: false };
    expect(dueMonths(stopped, '2027-01-30')).toEqual([]);
  });
  it('fecha futura: nada hasta que llegue', () => {
    const r = createRule({ type: 'gasto', categoryId: 'nec', subcategory: 'Alquiler', amount: 40_000, date: '2027-01-02', description: '' }, 'r2', '2026-12-20T10:00:00Z');
    expect(dueMonths(r, '2026-12-20')).toEqual([]);
    expect(dueMonths(r, '2027-01-02')).toEqual(['2027-01']);
  });
  it('sumar meses cruza años', () => expect(addMonths('2026-12', 1)).toBe('2027-01'));
});

describe('subcategorías propias', () => {
  const custom = { oci: ['Conciertos'] };
  it('se añaden detrás de las de siempre', () => expect(subcategoriesOf('oci', custom).at(-1)).toBe('Conciertos'));
  it('se pueden usar en un movimiento', () => {
    const input = { type: 'gasto' as const, categoryId: 'oci' as const, subcategory: 'Conciertos', amount: 3000, date: '2026-12-20', description: '' };
    expect(validateTransaction(input, custom)).toEqual({});
    expect(validateTransaction(input).subcategory).toBeDefined();
  });
  it('sin nombres vacíos ni repetidos (sin distinguir mayúsculas)', () => {
    expect(customSubcategoryProblem('oci', '  ', custom)).toBeTruthy();
    expect(customSubcategoryProblem('oci', 'viajes', custom)).toBe('nameExists');
    expect(customSubcategoryProblem('oci', 'conciertos', custom)).toBe('nameExists');
    expect(customSubcategoryProblem('oci', 'Teatro', custom)).toBeNull();
  });
});
