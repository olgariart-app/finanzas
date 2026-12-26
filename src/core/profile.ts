// Perfil y ajustes del presupuesto.
import { DEFAULT_ALLOCATION, DEFAULT_CATEGORIES, MAX_CATEGORY_NAME, MAX_SUBCATEGORY, REQUIRED, allocationTotal, defaultCategories } from './categories';
import { isValidISODate } from './dates';
import type { Allocation, CategoryDef, Cents, Currency, DateFormat, Profile, SubcategoryDef } from './types';

/** Meta anual que la app ponía por defecto hasta la 0.14 (6000 €): se trata como «sin meta». */
export const OLD_DEFAULT_ANNUAL_GOAL = 600_000;

export const DEFAULT_PROFILE: Profile = {
  name: '',
  monthlyIncome: 165_000,
  annualSavingsGoal: 0, // 0 = sin meta anual (0.15: no hay meta por defecto)
  allocation: { ...DEFAULT_ALLOCATION },
  categories: defaultCategories(),
  avatar: null,
  currency: 'EUR',
  monthStartDay: 1,
  weekStartsOn: 1,
  dateFormat: 'auto',
  savingsBalance: null,
  savingsBalanceDate: null,
};

export const CURRENCIES: readonly Currency[] = ['EUR', 'USD', 'GBP', 'CHF'];
export const DATE_FORMATS: readonly DateFormat[] = ['auto', 'dmy', 'mdy', 'ymd'];
/** Tamaño máximo de la foto de perfil guardada (data URL). */
export const MAX_AVATAR_LENGTH = 400_000;

/** Límite del ahorro total: 100 millones de euros. */
export const MAX_SAVINGS_BALANCE: Cents = 10_000_000_000;

export const MAX_NAME = 30;

export const isAllocationComplete = (p: Profile) => allocationTotal(p.allocation, p.categories) === 100;

type LegacyProfile = Partial<Profile> & { customSubcategories?: Record<string, unknown> };

/** Completa un perfil incompleto (de una copia antigua, por ejemplo) con los valores por defecto. */
export function normalizeProfile(p: LegacyProfile | undefined): Profile {
  const base = DEFAULT_PROFILE;
  const n = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : d);
  const categories = normalizeCategories(p?.categories, p?.customSubcategories);
  const allocation: Allocation = Object.fromEntries(categories.filter((c) => c.kind === 'gasto').map((c) => [c.id, Math.min(100, n(p?.allocation?.[c.id], base.allocation[c.id] ?? 0))]));
  const day = n(p?.monthStartDay, 1);
  return {
    name: typeof p?.name === 'string' ? p.name.slice(0, MAX_NAME) : base.name,
    monthlyIncome: n(p?.monthlyIncome, base.monthlyIncome),
    annualSavingsGoal: n(p?.annualSavingsGoal, base.annualSavingsGoal),
    allocation,
    categories,
    avatar: typeof p?.avatar === 'string' && p.avatar.startsWith('data:image/') && p.avatar.length <= MAX_AVATAR_LENGTH ? p.avatar : null,
    currency: CURRENCIES.includes(p?.currency as Currency) ? (p!.currency as Currency) : 'EUR',
    monthStartDay: day >= 1 && day <= 28 ? day : 1,
    weekStartsOn: p?.weekStartsOn === 0 ? 0 : 1,
    dateFormat: DATE_FORMATS.includes(p?.dateFormat as DateFormat) ? (p!.dateFormat as DateFormat) : 'auto',
    ...normalizeSavings(p?.savingsBalance, p?.savingsBalanceDate),
  };
}

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const isColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

/**
 * Categorías válidas. Sin categorías guardadas (perfil anterior a la 0.12): las de serie más las
 * subcategorías propias que tuviera. Siempre quedan las que necesitan los objetivos.
 */
export function normalizeCategories(raw: unknown, legacyCustom?: Record<string, unknown>): CategoryDef[] {
  let cats: CategoryDef[];
  if (Array.isArray(raw) && raw.length) {
    const seen = new Set<string>();
    cats = [];
    for (const c of raw as Partial<CategoryDef>[]) {
      const id = clean(c?.id, 40);
      if (!id || seen.has(id) || (c?.kind !== 'gasto' && c?.kind !== 'ingreso')) continue;
      seen.add(id);
      const keys = new Set<string>();
      const subcategories: SubcategoryDef[] = [];
      for (const s of Array.isArray(c.subcategories) ? c.subcategories : []) {
        const key = clean((s as SubcategoryDef)?.key, 60);
        if (!key || keys.has(key)) continue;
        keys.add(key);
        const name = clean((s as SubcategoryDef)?.name, MAX_SUBCATEGORY);
        subcategories.push({ key, name: name || null });
      }
      const name = clean(c.name, MAX_CATEGORY_NAME);
      cats.push({ id, kind: c.kind, name: name || null, icon: typeof c.icon === 'string' && c.icon ? c.icon.slice(0, 40) : null, color: isColor(c.color) ? c.color : null, isSaving: c.kind === 'gasto' && !!c.isSaving, subcategories });
    }
  } else {
    cats = defaultCategories();
    for (const c of cats) {
      const extra = legacyCustom?.[c.id];
      if (!Array.isArray(extra)) continue;
      for (const x of extra) {
        const key = clean(x, MAX_SUBCATEGORY);
        if (key && !c.subcategories.some((s) => s.key === key)) c.subcategories.push({ key, name: null });
      }
    }
  }
  // Las categorías y subcategorías de los objetivos siempre existen.
  for (const r of REQUIRED) {
    let c = cats.find((x) => x.id === r.categoryId);
    if (!c) {
      c = { ...DEFAULT_CATEGORIES.find((d) => d.id === r.categoryId)!, subcategories: [] };
      cats.push(c);
    }
    if (!c.subcategories.some((s) => s.key === r.subcategory)) c.subcategories.push({ key: r.subcategory, name: null });
  }
  return cats;
}

function normalizeSavings(v: unknown, d: unknown): Pick<Profile, 'savingsBalance' | 'savingsBalanceDate'> {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > MAX_SAVINGS_BALANCE) return { savingsBalance: null, savingsBalanceDate: null };
  return { savingsBalance: v, savingsBalanceDate: typeof d === 'string' && isValidISODate(d) ? d : null };
}

export type SavingsBalanceError = 'savingsInvalid' | 'amountTooLarge';

/** Comprueba el ahorro total escrito (null = quitarlo). */
export function savingsBalanceProblem(v: Cents | null): SavingsBalanceError | null {
  if (v === null) return null;
  if (!Number.isInteger(v) || v < 0) return 'savingsInvalid';
  if (v > MAX_SAVINGS_BALANCE) return 'amountTooLarge';
  return null;
}

