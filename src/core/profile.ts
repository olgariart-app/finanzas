// Perfil y ajustes del presupuesto.
import { DEFAULT_ALLOCATION, MAX_SUBCATEGORY, allocationTotal } from './categories';
import type { Profile } from './types';

export const DEFAULT_PROFILE: Profile = {
  name: '',
  monthlyIncome: 165_000,
  annualSavingsGoal: 600_000,
  allocation: { ...DEFAULT_ALLOCATION },
  customSubcategories: {},
};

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
