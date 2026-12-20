// Perfil y ajustes del presupuesto.
import { DEFAULT_ALLOCATION, MAX_SUBCATEGORY, allocationTotal } from './categories';
import { isValidISODate } from './dates';
import type { Cents, Profile } from './types';

export const DEFAULT_PROFILE: Profile = {
  name: '',
  monthlyIncome: 165_000,
  annualSavingsGoal: 600_000,
  allocation: { ...DEFAULT_ALLOCATION },
  customSubcategories: {},
  savingsBalance: null,
  savingsBalanceDate: null,
};

/** Límite del ahorro total: 100 millones de euros. */
export const MAX_SAVINGS_BALANCE: Cents = 10_000_000_000;

export const MAX_NAME = 30;

export const isAllocationComplete = (p: Profile) => allocationTotal(p.allocation) === 100;

/** Completa un perfil incompleto (de una copia antigua, por ejemplo) con los valores por defecto. */
export function normalizeProfile(p: Partial<Profile> | undefined): Profile {
  const base = DEFAULT_PROFILE;
  const n = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : d);
  return {
    name: typeof p?.name === 'string' ? p.name.slice(0, MAX_NAME) : base.name,
    monthlyIncome: n(p?.monthlyIncome, base.monthlyIncome),
    annualSavingsGoal: n(p?.annualSavingsGoal, base.annualSavingsGoal),
    allocation: Object.fromEntries(Object.entries(base.allocation).map(([k, d]) => [k, n(p?.allocation?.[k as keyof Profile['allocation']], d)])) as Profile['allocation'],
    customSubcategories: normalizeCustom(p?.customSubcategories),
    ...normalizeSavings(p?.savingsBalance, p?.savingsBalanceDate),
  };
}

const CATEGORY_KEYS = ['nec', 'oci', 'for', 'sal', 'aho', 'inv', 'ing'] as const;

function normalizeCustom(c: unknown): Profile['customSubcategories'] {
  const out: Profile['customSubcategories'] = {};
  if (!c || typeof c !== 'object') return out;
  for (const k of CATEGORY_KEYS) {
    const list = (c as Record<string, unknown>)[k];
    if (!Array.isArray(list)) continue;
    const clean = [...new Set(list.filter((x): x is string => typeof x === 'string').map((x) => x.trim().slice(0, MAX_SUBCATEGORY)).filter(Boolean))];
    if (clean.length) out[k] = clean;
  }
  return out;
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

/** Reparto del ahorro total entre los objetivos y lo que queda sin asignar (si se ha indicado). */
export function savingsSplit(balance: Cents, inGoals: Cents): { inGoals: Cents; free: Cents; overAssigned: boolean } {
  return { inGoals, free: Math.max(0, balance - inGoals), overAssigned: inGoals > balance };
}
