import { defaultCategories } from '../src/core/categories';
import { describe, expect, it } from 'vitest';
import { parseAmount } from '../src/core/money';
import { createTransaction, isValid, validateTransaction } from '../src/core/transactions';
import { allocationTotal, ALLOCATION_PRESETS } from '../src/core/categories';
import { normalizeProfile } from '../src/core/profile';
import { sampleTransactions } from '../src/core/sample';
import { transactionsToCsv } from '../src/core/csv';
import { isValidISODate, monthsElapsed, weekdayMondayFirst } from '../src/core/dates';
import { tx } from './helpers';

describe('importes', () => {
  it.each([
    ['12,50', 1250], ['12.5', 1250], ['1.250', 125000], ['1.250,75', 125075], [' 40 € ', 4000], ['0,1', 10], ['abc', null], ['', null], ['1,2,3', null],
  ])('%s → %s', (text, cents) => expect(parseAmount(text)).toBe(cents));
});

const CATS = defaultCategories();

describe('validación de movimientos', () => {
  const ok = { type: 'gasto' as const, categoryId: 'nec' as const, subcategory: 'Súper', amount: 1250, date: '2026-03-01', description: 'Compra' };
  it('movimiento correcto', () => expect(isValid(validateTransaction(ok, CATS))).toBe(true));
  it('sin cantidad', () => expect(validateTransaction({ ...ok, amount: null }, CATS).amount).toBeDefined());
  it('categoría de ingreso en un gasto', () => expect(validateTransaction({ ...ok, categoryId: 'ing' }, CATS).categoryId).toBeDefined());
  it('subcategoría de otra partida', () => expect(validateTransaction({ ...ok, subcategory: 'Fondos' }, CATS).subcategory).toBeDefined());
  it('fecha imposible', () => expect(validateTransaction({ ...ok, date: '2026-02-30' }, CATS).date).toBeDefined());
  it('crear recorta la descripción', () => expect(createTransaction({ ...ok, description: '  Compra  ' }, 'id1', '2026-03-01T10:00:00Z').description).toBe('Compra'));
});

describe('perfil y repartos', () => {
  it('los repartos predefinidos suman 100', () => {
    for (const a of Object.values(ALLOCATION_PRESETS)) expect(allocationTotal(a)).toBe(100);
  });
  it('un perfil incompleto se completa', () => {
    const p = normalizeProfile({ name: 'Olga', monthlyIncome: -5 });
    expect(p.name).toBe('Olga');
    expect(p.monthlyIncome).toBe(165_000);
    expect(allocationTotal(p.allocation)).toBe(100);
  });
});

describe('fechas', () => {
  it('validez', () => {
    expect(isValidISODate('2024-02-29')).toBe(true);
    expect(isValidISODate('2026-13-01')).toBe(false);
  });
  it('lunes primero', () => expect(weekdayMondayFirst('2026-12-20')).toBe(6)); // domingo
  it('meses empezados', () => {
    const now = new Date(2026, 11, 20);
    expect([monthsElapsed(2025, now), monthsElapsed(2026, now), monthsElapsed(2027, now)]).toEqual([12, 12, 0]);
  });
});

describe('datos de ejemplo', () => {
  const now = new Date(2026, 11, 20, 12);
  const s = sampleTransactions(now);
  it('siempre los mismos, marcados como ejemplo y sin fechas futuras', () => {
    expect(sampleTransactions(now)).toEqual(s);
    expect(s.every((t) => t.isSample && t.date <= '2026-12-20')).toBe(true);
    expect(s.every((t) => Number.isInteger(t.amount) && t.amount > 0)).toBe(true);
  });
  it('identificadores únicos', () => expect(new Set(s.map((t) => t.id)).size).toBe(s.length));
});

describe('CSV', () => {
  it('cabecera, coma decimal y comillas cuando hace falta', () => {
    const labels = { headers: ['fecha', 'tipo', 'categoria', 'subcategoria', 'descripcion', 'cantidad'] as [string, string, string, string, string, string], type: (t: string) => t, category: () => 'Ocio y extras', subcategory: (s: string) => s, decimalSeparator: ',' as const };
    const csv = transactionsToCsv([tx('2026-03-01', 'gasto', 'oci', 'Restaurantes', 12.5, { description: 'Cena; amigos' })], labels);
    expect(csv).toBe('fecha;tipo;categoria;subcategoria;descripcion;cantidad\n2026-03-01;gasto;Ocio y extras;Restaurantes;"Cena; amigos";12,50');
  });
});
