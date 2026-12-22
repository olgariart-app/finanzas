// Dinero disponible, próximos pagos, búsqueda, ritmo de objetivos y observaciones del mes.
import { describe, expect, it } from 'vitest';
import { canConfirm, confirmOccurrence, dueOccurrences, monthPlan, pendingOccurrences, registeredIds, skipOccurrence, suggestedDate, upcomingOccurrences } from '../src/core/monthPlan';
import { createRule } from '../src/core/recurring';
import { emptyFilter, filterTransactions, hasFilters, lastMonth, listTotals } from '../src/core/search';
import { goalPace } from '../src/core/goals';
import { monthInsights } from '../src/core/insights';
import { DEFAULT_PROFILE } from '../src/core/profile';
import type { RecurringRule, SavingsGoal, Transaction } from '../src/core/types';
import { summarize } from '../src/core/stats';
import { tx } from './helpers';

const P = DEFAULT_PROFILE;
const rent = createRule({ type: 'gasto', categoryId: 'nec', subcategory: 'Alquiler', amount: 70_000, date: '2026-10-25', description: 'Alquiler' }, 'alq', '2026-10-01T10:00:00Z');
const gym = createRule({ type: 'gasto', categoryId: 'sal', subcategory: 'Deporte', amount: 3_990, date: '2026-10-02', description: 'Gimnasio' }, 'gym', '2026-10-01T10:00:00Z');
const salary = createRule({ type: 'ingreso', categoryId: 'ing', subcategory: 'Salario', amount: 200_000, date: '2026-10-28', description: 'Nómina' }, 'sal', '2026-10-01T10:00:00Z');
/** Reglas con todos los meses cuya fecha ya ha llegado confirmados (en su fecha prevista). */
function upToDate(rules: RecurringRule[], today: string) {
  const txs: Transaction[] = [];
  for (const r of rules)
    for (const o of pendingOccurrences(r, today, today.slice(0, 7), registeredIds(txs)))
      if (o.date <= today) {
        const c = confirmOccurrence(r, o.month, txs, { date: o.date, amount: r.amount }, today, `${o.date}T08:00:00Z`);
        if (c.ok) txs.push(c.transaction);
      }
  return { rules, txs };
}

describe('dinero disponible hasta final de mes', () => {
  it('sin movimientos ni fijos: no inventa una cifra', () => {
    const p = monthPlan([], [], P, '2026-12-20');
    expect(p.status).toBe('sin-datos');
    expect(p.perDay).toBeNull();
    expect(p.daysLeft).toBe(12);
  });
  it('descuenta los gastos fijos pendientes y no los ya registrados', () => {
    const { rules, txs } = upToDate([rent, gym], '2026-12-20'); // gimnasio de diciembre ya registrado, alquiler no
    const all: Transaction[] = [...txs, tx('2026-12-01', 'ingreso', 'ing', 'Salario', 1500), tx('2026-12-10', 'gasto', 'oci', 'Restaurantes', 60)];
    const p = monthPlan(all, rules, P, '2026-12-20');
    expect(p.balance).toBe(150_000 - 6_000 - 3_990);
    expect(p.pendingFixed).toBe(70_000);
    expect(p.pendingCount).toBe(1);
    expect(p.margin).toBe(p.balance - 70_000);
    expect(p.status).toBe('ok');
    expect(p.perDay).toBe(Math.floor(p.margin / 12));
  });
  it('suma los ingresos fijos previstos que aún no han llegado', () => {
    const { rules, txs } = upToDate([salary, rent], '2026-12-20');
    const p = monthPlan(txs, rules, P, '2026-12-20');
    expect(p.expectedIncome).toBe(200_000);
    expect(p.available).toBe(200_000);
    expect(p.margin).toBe(130_000);
    expect(p.status).toBe('ok');
  });
  it('avisa si los pagos superan lo disponible', () => {
    const { rules, txs } = upToDate([rent], '2026-12-20');
    const p = monthPlan([...txs, tx('2026-12-01', 'ingreso', 'ing', 'Extra', 300)], rules, P, '2026-12-20');
    expect(p.status).toBe('justo');
    expect(p.margin).toBe(30_000 - 70_000);
    expect(p.perDay).toBeNull();
  });
  it('borrar un mes confirmado lo devuelve a pendiente (no ocurrió); omitirlo lo quita', () => {
    const { rules } = upToDate([rent], '2026-12-26'); // diciembre confirmado…
    const p = monthPlan([tx('2026-12-01', 'ingreso', 'ing', 'Extra', 300)], rules, P, '2026-12-26'); // …y su movimiento borrado
    expect(p.pendingFixed).toBe(70_000);
    const skipped = skipOccurrence(rules[0], '2026-12');
    expect(monthPlan([tx('2026-12-01', 'ingreso', 'ing', 'Extra', 300)], [skipped], P, '2026-12-26').pendingFixed).toBe(0);
  });
  it('lo pendiente no cuenta en los totales hasta confirmarlo', () => {
    const rules = [rent, salary];
    const p = monthPlan([], rules, P, '2026-12-30'); // nada confirmado
    expect(p.balance).toBe(0);
    expect(p.expectedIncome).toBe(200_000);
    expect(p.pendingFixed).toBe(70_000);
    // Los meses anteriores sin confirmar no son de este mes, pero salen como pendientes.
    const due = dueOccurrences(rules, [], '2026-12-30').map((o) => `${o.rule.id}:${o.month}`);
    expect(due).toEqual(['alq:2026-10', 'sal:2026-10', 'alq:2026-11', 'sal:2026-11', 'alq:2026-12', 'sal:2026-12']);
  });
  it('los fijos de antes de la 0.11 no reabren los meses ya apuntados', () => {
    const legacy = { ...rent, generatedThrough: '2026-12' };
    expect(pendingOccurrences(legacy, '2026-12-30', '2027-01', new Set()).map((o) => o.month)).toEqual(['2027-01']);
  });
  it('lo apartado a ahorro no cuenta como disponible', () => {
    const p = monthPlan([tx('2026-12-01', 'ingreso', 'ing', 'Salario', 1000), tx('2026-12-02', 'gasto', 'aho', 'Hucha', 300)], [], P, '2026-12-20');
    expect(p.available).toBe(70_000);
  });
  it('último día del mes y cambio de año', () => {
    expect(monthPlan([], [], P, '2026-12-31').daysLeft).toBe(1);
    const { rules, txs } = upToDate([gym], '2026-12-31');
    const next = upcomingOccurrences(rules, txs, '2026-12-31');
    expect(next[0]).toMatchObject({ month: '2027-01', date: '2027-01-02', daysUntil: 2 });
  });
});

describe('próximos pagos', () => {
  it('ordenados por fecha, ingresos y gastos, del mes actual y el siguiente', () => {
    const { rules, txs } = upToDate([rent, gym, salary], '2026-12-20');
    const up = upcomingOccurrences(rules, txs, '2026-12-20');
    expect(up.map((o) => `${o.rule.id}:${o.date}`)).toEqual(['alq:2026-12-25', 'sal:2026-12-28', 'gym:2027-01-02', 'alq:2027-01-25', 'sal:2027-01-28']);
    expect(up[0].daysUntil).toBe(5);
    expect(upcomingOccurrences(rules, txs, '2026-12-20', 'gasto').map((o) => o.rule.id)).toEqual(['alq', 'gym', 'alq']);
  });
  it('un fijo parado no aparece', () => {
    const { rules, txs } = upToDate([{ ...rent, active: false }], '2026-12-20');
    expect(upcomingOccurrences(rules, txs, '2026-12-20')).toEqual([]);
  });
  it('confirmar crea el movimiento una vez, con la fecha y el importe elegidos', () => {
    const { rules, txs } = upToDate([rent], '2026-12-20');
    const o = upcomingOccurrences(rules, txs, '2026-12-20')[0];
    expect(canConfirm(o, '2026-12-20')).toBe(true);
    expect(suggestedDate(o, '2026-12-20')).toBe('2026-12-20'); // aún no ha llegado: hoy
    expect(suggestedDate(o, '2026-12-27')).toBe('2026-12-25'); // ya pasó: la prevista
    const r = confirmOccurrence(rules[0], '2026-12', txs, { date: '2026-12-20', amount: 71_500 }, '2026-12-20', '2026-12-20T09:00:00Z');
    if (!r.ok) throw new Error(r.error);
    expect(r.transaction).toMatchObject({ id: 'fijo:alq:2026-12', date: '2026-12-20', amount: 71_500, recurringId: 'alq' });
    expect(confirmOccurrence(rules[0], '2026-12', [...txs, r.transaction], { date: '2026-12-20', amount: 70_000 }, '2026-12-20', '')).toEqual({ ok: false, error: 'notPending' });
    expect(monthPlan([...txs, r.transaction], rules, P, '2026-12-20').pendingFixed).toBe(0);
  });
  it('el mes siguiente se puede marcar por adelantado (con fecha de hoy); más allá, no', () => {
    const { rules, txs } = upToDate([gym], '2026-12-20');
    const o = upcomingOccurrences(rules, txs, '2026-12-20')[0];
    expect(o.month).toBe('2027-01');
    expect(canConfirm(o, '2026-12-20')).toBe(true);
    expect(suggestedDate(o, '2026-12-20')).toBe('2026-12-20');
    const early = confirmOccurrence(rules[0], '2027-01', txs, { date: '2026-12-20', amount: 3_990 }, '2026-12-20', '');
    expect(early).toMatchObject({ ok: true, transaction: { id: 'fijo:gym:2027-01', date: '2026-12-20' } });
    expect(confirmOccurrence(rules[0], '2027-02', txs, { date: '2026-12-20', amount: 3_990 }, '2026-12-20', '')).toEqual({ ok: false, error: 'futureMonth' });
    const { rules: r2, txs: t2 } = upToDate([rent], '2026-12-20');
    expect(confirmOccurrence(r2[0], '2026-12', t2, { date: '2026-12-21', amount: 1 }, '2026-12-20', '')).toEqual({ ok: false, error: 'futureDate' });
    expect(confirmOccurrence(r2[0], '2026-12', t2, { date: '2026-12-20', amount: null }, '2026-12-20', '')).toEqual({ ok: false, error: 'amountRequired' });
  });
});

describe('búsqueda y filtros', () => {
  const now = new Date(2026, 11, 20);
  const list = [
    tx('2026-12-18', 'gasto', 'oci', 'Restaurantes', 44.58, { description: 'Pizza' }),
    tx('2026-12-05', 'gasto', 'nec', 'Súper', 88.3, { description: 'Compra semanal' }),
    tx('2026-12-01', 'ingreso', 'ing', 'Salario', 2000, { description: 'Nómina' }),
    tx('2026-11-20', 'gasto', 'oci', 'Restaurantes', 30, { description: 'Café con Ana' }),
    tx('2025-06-01', 'gasto', 'nec', 'Súper', 12, { description: 'Compra' }),
  ];
  const text = (t: Transaction) => `${t.description} ${t.subcategory}`;
  it('por defecto: este mes, sin filtros', () => {
    const f = emptyFilter(now);
    expect(filterTransactions(list, f, text).map((t) => t.description)).toEqual(['Pizza', 'Compra semanal', 'Nómina']);
    expect(hasFilters(f, now)).toBe(false);
  });
  it('texto sin acentos ni mayúsculas, en todo el historial', () => {
    const f = { ...emptyFilter(now), text: 'CAFE', period: { kind: 'all' as const } };
    expect(filterTransactions(list, f, text).map((t) => t.description)).toEqual(['Café con Ana']);
    expect(hasFilters(f, now)).toBe(true);
  });
  it('los filtros se combinan', () => {
    const f = { ...emptyFilter(now), type: 'gasto' as const, categoryId: 'nec' as const, period: { kind: 'all' as const }, min: 1000, max: 10000 };
    expect(filterTransactions(list, f, text).map((t) => t.description)).toEqual(['Compra semanal', 'Compra']);
    expect(filterTransactions(list, { ...f, text: 'semanal' }, text)).toHaveLength(1);
  });
  it('mes anterior (también en enero) y totales', () => {
    expect(filterTransactions(list, { ...emptyFilter(now), period: lastMonth(now) }, text).map((t) => t.description)).toEqual(['Café con Ana']);
    expect(lastMonth(new Date(2027, 0, 5))).toEqual({ kind: 'month', year: 2026, month: 11 });
    expect(listTotals(list.slice(0, 3))).toEqual({ income: 200_000, out: 4_458 + 8_830 });
  });
  it('no modifica la lista original', () => {
    const copy = JSON.stringify(list);
    filterTransactions(list, { ...emptyFilter(now), text: 'x' }, text);
    expect(JSON.stringify(list)).toBe(copy);
  });
});

describe('ritmo de los objetivos', () => {
  const base: SavingsGoal = { id: 'g', name: 'Viaje', icon: 'plane', target: 120_000, saved: 30_000, targetDate: '2027-12-01', createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '' };
  it('sin fecha no opina (salvo si ya está conseguido)', () => {
    expect(goalPace({ ...base, targetDate: null }, '2027-06-01')).toBeNull();
    expect(goalPace({ ...base, targetDate: null, saved: 120_000 }, '2027-06-01')?.status).toBe('conseguido');
  });
  it('en la primera semana aún no opina', () => expect(goalPace(base, '2026-12-05')).toBeNull());
  it('en línea o retrasado según lo esperado a hoy', () => {
    expect(goalPace(base, '2027-02-01')?.status).toBe('en-linea'); // esperado ≈ 17 %, lleva 25 %
    const later = goalPace(base, '2027-08-01')!; // esperado ≈ 67 %
    expect(later.status).toBe('retrasado');
    expect(later.expected).toBeCloseTo(242 / 365, 2);
  });
  it('fecha pasada sin llegar: retrasado', () => expect(goalPace(base, '2027-12-02')?.status).toBe('retrasado'));
});

describe('observaciones del mes', () => {
  const now = new Date(2026, 11, 20);
  it('sin movimientos o mes futuro: sin conclusiones', () => {
    expect(monthInsights([], P, 2026, 11, now)).toEqual([{ code: 'sin-datos' }]);
    expect(monthInsights([tx('2026-12-01', 'gasto', 'nec', 'Súper', 5)], P, 2027, 0, now)).toEqual([{ code: 'sin-datos' }]);
  });
  it('mes en curso: compara el mismo tramo de días y da el ahorro «por ahora»', () => {
    const txs = [
      tx('2026-11-05', 'gasto', 'nec', 'Súper', 100),
      tx('2026-11-25', 'gasto', 'nec', 'Súper', 500), // después del día 20: no cuenta
      tx('2026-12-01', 'ingreso', 'ing', 'Salario', 1000),
      tx('2026-12-03', 'gasto', 'oci', 'Restaurantes', 15),
    ];
    const r = monthInsights(txs, P, 2026, 11, now);
    expect(r[0]).toEqual({ code: 'gasto-menos', amount: 8_500, partial: true, prevYear: 2026, prevMonth: 10 });
    expect(r[1]).toEqual({ code: 'tasa-ahorro', rate: 0.985, partial: true });
    expect(r[2]).toEqual({ code: 'categoria-principal', bucketId: 'oci', share: 1 });
  });
  it('mes terminado: compara el ahorro aparte del gasto', () => {
    const txs = [
      tx('2026-10-01', 'ingreso', 'ing', 'Salario', 1000),
      tx('2026-10-10', 'gasto', 'nec', 'Súper', 400),
      tx('2026-11-01', 'ingreso', 'ing', 'Salario', 1200),
      tx('2026-11-10', 'gasto', 'nec', 'Súper', 450),
    ];
    const r = monthInsights(txs, P, 2026, 10, now);
    expect(r[0]).toMatchObject({ code: 'gasto-mas', amount: 5_000, partial: false });
    expect(r[1]).toMatchObject({ code: 'ahorro-mas', amount: 15_000 });
  });
  it('sin mes anterior: no compara; sin ingresos: lo dice', () => {
    const r = monthInsights([tx('2026-12-03', 'gasto', 'nec', 'Súper', 20)], P, 2026, 11, now);
    expect(r.map((x) => x.code)).toEqual(['sin-ingresos', 'categoria-principal']);
  });
});

describe('ahorros: iniciales, neto desde el inicio y total', () => {
  it('neto = ingresos − gastos (aportaciones incluidas); los iniciales van aparte y no son ingreso', async () => {
    const { savingsSummary } = await import('../src/core/savings');
    const goal: SavingsGoal = { id: 'g', name: 'Viaje', icon: 'plane', target: 500_000, saved: 50_000, targetDate: null, createdAt: '', updatedAt: '' };
    const txs = [
      tx('2026-12-01', 'ingreso', 'ing', 'Salario', 2000),
      tx('2026-12-02', 'gasto', 'nec', 'Súper', 1300),
      tx('2026-12-04', 'gasto', 'aho', 'Objetivo', 200, { goalId: 'g' }), // aportación: es gasto
    ];
    const s = savingsSummary({ ...P, savingsBalance: 1_000_000, savingsBalanceDate: '2026-12-01' }, txs, [goal]);
    expect(s).toEqual({ initial: 1_000_000, sinceStart: 50_000, total: 1_050_000, inGoals: 70_000 });
    // Coincide con el ahorro neto del mes de Inicio: 2000 − 1300 − 200 = 500 €.
    expect(summarize(txs, P, { year: 2026, month: 11 }, new Date(2026, 11, 20)).saved).toBe(50_000);
    // Cambiar los iniciales recalcula el total; un objetivo finalizado no cuenta en «en objetivos».
    expect(savingsSummary(P, txs, [{ ...goal, finishedAt: '2026-12-10' }])).toMatchObject({ initial: null, total: 50_000, inGoals: 0 });
  });
});
