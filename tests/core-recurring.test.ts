import { describe, expect, it } from 'vitest';
import { addMonths, createRule, occurrenceDate, occurrenceId } from '../src/core/recurring';
import { defaultCategories, subcategoriesOf, subcategoryProblem } from '../src/core/categories';
import { addSubcategory } from '../src/core/categoryEdit';
import { validateTransaction } from '../src/core/transactions';

const salary = createRule({ type: 'ingreso', categoryId: 'ing', subcategory: 'Salario', amount: 165_000, date: '2026-09-28', description: 'Nómina' }, 'r1', '2026-09-28T10:00:00Z');

describe('ingresos y gastos fijos', () => {
  it('la regla toma el día y el mes de la fecha elegida', () => {
    expect(salary).toMatchObject({ dayOfMonth: 28, startMonth: '2026-09', generatedThrough: null, active: true });
  });
  it('un día 31 cae el último día en los meses cortos', () => {
    expect(occurrenceDate({ dayOfMonth: 31 }, '2026-02')).toBe('2026-02-28');
    expect(occurrenceDate({ dayOfMonth: 31 }, '2028-02')).toBe('2028-02-29');
  });
  it('cada mes tiene un id fijo', () => expect(occurrenceId('r1', '2026-12')).toBe('fijo:r1:2026-12'));
  it('una regla nueva no tiene meses omitidos ni apuntados solos', () => expect(salary).toMatchObject({ skipped: [], generatedThrough: null }));
  it('sumar meses cruza años', () => expect(addMonths('2026-12', 1)).toBe('2027-01'));
});

describe('subcategorías propias', () => {
  const display = (k: string) => k;
  const base = defaultCategories();
  const added = addSubcategory(base, 'oci', 'Conciertos', display);
  const cats = added.ok ? added.categories : base;
  it('se añaden detrás de las de la categoría', () => expect(subcategoriesOf(cats, 'oci').at(-1)).toBe('Conciertos'));
  it('se pueden usar en un movimiento', () => {
    const input = { type: 'gasto' as const, categoryId: 'oci' as const, subcategory: 'Conciertos', amount: 3000, date: '2026-12-20', description: '' };
    expect(validateTransaction(input, cats)).toEqual({});
    expect(validateTransaction(input, base).subcategory).toBeDefined();
  });
  it('sin nombres vacíos ni repetidos (sin distinguir mayúsculas)', () => {
    expect(subcategoryProblem(cats, 'oci', '  ')).toBeTruthy();
    expect(subcategoryProblem(cats, 'oci', 'viajes')).toBe('nameExists');
    expect(subcategoryProblem(cats, 'oci', 'conciertos')).toBe('nameExists');
    expect(subcategoryProblem(cats, 'oci', 'Teatro')).toBeNull();
  });
});
