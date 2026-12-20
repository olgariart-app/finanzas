// Perfil y ajustes del presupuesto.
import { DEFAULT_ALLOCATION, allocationTotal } from './categories';
import type { Profile } from './types';

export const DEFAULT_PROFILE: Profile = {
  name: '',
  monthlyIncome: 165_000,
  annualSavingsGoal: 600_000,
  allocation: { ...DEFAULT_ALLOCATION },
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
  };
}
