// Perfil y ajustes del presupuesto.
import { customSubcategoryProblem, type SubcategoryProblem } from '../core/categories';
import { DEFAULT_PROFILE, normalizeProfile, savingsBalanceProblem, type SavingsBalanceError } from '../core/profile';
import { toISODate } from '../core/dates';
import type { CategoryId, Cents, Profile } from '../core/types';
import { db } from './db';

export async function getProfile(): Promise<Profile> {
  const row = await db().settings.get('profile');
  return normalizeProfile(row?.value ?? DEFAULT_PROFILE);
}

export async function updateProfile(patch: Partial<Profile>): Promise<Profile> {
  return db().transaction('rw', db().settings, async () => {
    const next = normalizeProfile({ ...(await getProfile()), ...patch });
    await db().settings.put({ key: 'profile', value: next });
    return next;
  });
}

/** Guarda (o quita, con null) el ahorro total, con la fecha de hoy. */
export async function setSavingsBalance(value: Cents | null, now = new Date()): Promise<{ ok: true } | { ok: false; error: SavingsBalanceError }> {
  const error = savingsBalanceProblem(value);
  if (error) return { ok: false, error };
  await updateProfile({ savingsBalance: value, savingsBalanceDate: value === null ? null : toISODate(now) });
  return { ok: true };
}

/** Añade una subcategoría propia. Devuelve el motivo si no se puede. */
export async function addCustomSubcategory(categoryId: CategoryId, name: string): Promise<{ ok: true; name: string } | { ok: false; error: SubcategoryProblem }> {
  return db().transaction('rw', db().settings, async () => {
    const p = await getProfile();
    const problem = customSubcategoryProblem(categoryId, name, p.customSubcategories);
    if (problem) return { ok: false as const, error: problem };
    const clean = name.trim();
    await updateProfile({ customSubcategories: { ...p.customSubcategories, [categoryId]: [...(p.customSubcategories[categoryId] ?? []), clean] } });
    return { ok: true as const, name: clean };
  });
}

/** Quita una subcategoría propia de la lista. Los movimientos que la usan no cambian. */
export async function removeCustomSubcategory(categoryId: CategoryId, name: string): Promise<void> {
  const p = await getProfile();
  await updateProfile({ customSubcategories: { ...p.customSubcategories, [categoryId]: (p.customSubcategories[categoryId] ?? []).filter((s) => s !== name) } });
}
