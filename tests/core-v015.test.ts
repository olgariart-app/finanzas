// 0.15: meta anual sin valor por defecto (migración 8 → 9) y el informe en Excel.
import Dexie from 'dexie';
import { strFromU8, unzipSync } from 'fflate';
import { afterEach, describe, expect, it } from 'vitest';
import { migrate } from '../src/core/backup/format';
import { DEFAULT_PROFILE, OLD_DEFAULT_ANNUAL_GOAL } from '../src/core/profile';
import { monthReport, yearReport } from '../src/core/report';
import { AppDB, db, useDatabaseForTests } from '../src/data/db';
import { excelReport, type ExcelText } from '../src/ui/reports/excel';

describe('meta anual', () => {
  it('no hay meta por defecto', () => expect(DEFAULT_PROFILE.annualSavingsGoal).toBe(0));
  it('copias: la de 6000 € que ponía la app pasa a «sin meta»; otra cantidad se conserva', () => {
    const d = (goal: number) => ({ profile: { ...DEFAULT_PROFILE, annualSavingsGoal: goal }, transactions: [], recurring: [], goals: [] });
    expect(migrate(d(OLD_DEFAULT_ANNUAL_GOAL), 8).profile?.annualSavingsGoal).toBe(0);
    expect(migrate(d(450_000), 8).profile?.annualSavingsGoal).toBe(450_000);
  });
  describe('base de datos', () => {
    const name = 'v015-db';
    afterEach(async () => {
      db().close();
      await Dexie.delete(name);
    });
    it('la versión 8 pasa a la 9 quitando solo la meta por defecto', async () => {
      const old = new Dexie(name);
      old.version(8).stores({ transactions: 'id, date, type, categoryId', settings: 'key', meta: 'key', snapshots: '++id, createdAt, reason', recurring: 'id', goals: 'id' });
      await old.open();
      await old.table('settings').put({ key: 'profile', value: { ...DEFAULT_PROFILE, name: 'Olga', annualSavingsGoal: OLD_DEFAULT_ANNUAL_GOAL } });
      await old.table('transactions').put({ id: 'x', date: '2026-12-01', type: 'gasto', categoryId: 'oci', subcategory: 'Planes', amount: 100, description: '', createdAt: '' });
      old.close();
      useDatabaseForTests(new AppDB(name));
      await db().open();
      expect(db().verno).toBe(9);
      const p = (await db().settings.get('profile'))?.value;
      expect(p).toMatchObject({ name: 'Olga', annualSavingsGoal: 0 });
      expect(await db().transactions.count()).toBe(1);
    });
  });
});

const tx = (id: string, date: string, type: 'gasto' | 'ingreso', categoryId: string, subcategory: string, euros: number) => ({ id, date, type, categoryId, subcategory, amount: euros * 100, description: '', createdAt: `${date}T10:00:00Z` });
const data = {
  profile: { ...DEFAULT_PROFILE, savingsBalance: 100_000 },
  transactions: [
    tx('a', '2026-11-01', 'ingreso', 'ing', 'Salario', 2000),
    tx('b', '2026-12-01', 'ingreso', 'ing', 'Salario', 2200),
    tx('c', '2026-12-03', 'gasto', 'nec', 'Alquiler', 900),
    tx('d', '2026-12-05', 'gasto', 'oci', 'Planes', 120.5),
    tx('e', '2026-12-08', 'gasto', 'aho', 'Hucha', 300),
  ],
  recurring: [],
  goals: [],
};
const x: ExcelText = {
  t: (k, p) => `${k}${p ? JSON.stringify(p) : ''}`,
  category: (id) => id,
  categoryColor: () => '#7cc4f0',
  sub: (k) => k,
  description: (t) => t.description || t.subcategory,
  monthYear: (y, m) => `${m + 1}/${y}`,
  monthShort: (m) => String(m + 1),
  fullDate: (d) => d,
  moneyFmt: '#,##0.00 "€"',
  dateFmt: 'dd/mm/yyyy',
  appVersion: '0.15.0',
  today: 'hoy',
};
const now = new Date(2026, 11, 26);

describe('informe en Excel', () => {
  const files = unzipSync(excelReport(monthReport(data, 2026, 11, now), 'month', x));
  const text = (p: string) => strFromU8(files[p]);
  it('es un libro de Excel con sus hojas, estilos y gráficos nativos', () => {
    for (const p of ['[Content_Types].xml', 'xl/workbook.xml', 'xl/styles.xml', 'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet4.xml', 'xl/charts/chart1.xml', 'xl/drawings/drawing1.xml']) expect(files[p], p).toBeTruthy();
    expect(text('xl/charts/chart1.xml')).toContain('<c:doughnutChart>');
    expect(Object.keys(files).filter((f) => f.startsWith('xl/charts/')).map((f) => text(f).match(/<c:(doughnut|bar|line)Chart>/)?.[1])).toEqual(['doughnut', 'doughnut', 'bar', 'line']);
    expect(text('[Content_Types].xml')).toContain('/xl/charts/chart4.xml');
  });
  it('los totales son fórmulas sobre los movimientos con el resultado de la app ya calculado', () => {
    const s = text('xl/worksheets/sheet1.xml');
    // Ingresos 2200, gastos 1020,50 (sin la hucha), ahorro 300, balance 879,50.
    expect(s).toMatch(/<c r="B7" s="\d+"><f>SUMIFS\('excel.sheetMovements'!\$G\$5:\$G\$8,'excel.sheetMovements'!\$F\$5:\$F\$8,&quot;excel.groupIncome&quot;\)<\/f><v>2200<\/v><\/c>/);
    expect(s).toMatch(/<c r="B8" s="\d+"><f>SUMIFS[^<]*&quot;excel.groupExpense&quot;\)<\/f><v>1020.5<\/v>/);
    expect(s).toMatch(/<c r="B9" s="\d+"><f>SUMIFS[^<]*&quot;excel.groupSaving&quot;\)<\/f><v>300<\/v>/);
    expect(s).toMatch(/<c r="B10" s="\d+"><f>B7-B8-B9<\/f><v>879.5<\/v>/);
  });
  it('sin movimientos ni objetivos sigue siendo un libro válido, sin hoja de objetivos', () => {
    const f = unzipSync(excelReport(yearReport({ ...data, transactions: [] }, 2026, now), 'year', x));
    expect(strFromU8(f['xl/workbook.xml']).match(/<sheet /g)).toHaveLength(4);
    expect(Object.keys(f).filter((p) => p.startsWith('xl/charts/'))).toHaveLength(2);
  });
});

describe('ordenar subcategorías arrastrando', () => {
  it('lleva una subcategoría a cualquier posición de su lista', async () => {
    const { moveSubcategoryToIndex } = await import('../src/core/categoryEdit');
    const keys = (c: typeof DEFAULT_PROFILE.categories) => c.find((x) => x.id === 'oci')!.subcategories.map((s) => s.key);
    const base = keys(DEFAULT_PROFILE.categories);
    expect(keys(moveSubcategoryToIndex(DEFAULT_PROFILE.categories, 'oci', base[0], 2))).toEqual([base[1], base[2], base[0], ...base.slice(3)]);
    expect(keys(moveSubcategoryToIndex(DEFAULT_PROFILE.categories, 'oci', base[3], 0))).toEqual([base[3], base[0], base[1], base[2], ...base.slice(4)]);
    expect(keys(moveSubcategoryToIndex(DEFAULT_PROFILE.categories, 'oci', base[1], 99)).at(-1)).toBe(base[1]);
  });
});
