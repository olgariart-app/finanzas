// Perfil y ajustes del presupuesto.
import { addSubcategory, reassign, type Reassign } from '../core/categoryEdit';
import type { SubcategoryProblem } from '../core/categories';
import { DEFAULT_PROFILE, normalizeProfile, savingsBalanceProblem, type SavingsBalanceError } from '../core/profile';
import { toISODate } from '../core/dates';
import type { Allocation, CategoryDef, CategoryId, Cents, Profile, RecurringRule } from '../core/types';
import { db } from './db';
import { takeSnapshot } from './snapshots';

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

/** Guarda las categorías y el reparto (cambios que no mueven movimientos). */
export async function saveCategories(categories: CategoryDef[], allocation?: Allocation): Promise<Profile> {
  return updateProfile(allocation ? { categories, allocation } : { categories });
}

/**
 * Cambio de categorías que mueve movimientos (borrar una categoría o subcategoría con
 * movimientos y reasignarlos). Todo en una transacción y con una instantánea antes, para
 * poder deshacerlo. Mueve también los fijos que la usaban.
 */
export async function applyCategoryChange(change: { categories: CategoryDef[]; allocation?: Allocation; from: { categoryId: CategoryId; subcategory?: string }; target: Reassign | null }, now = new Date()): Promise<number> {
  await takeSnapshot('antes-de-borrar', now);
  return db().transaction('rw', db().settings, db().transactions, db().recurring, async () => {
    let moved = 0;
    if (change.target) {
      const target = change.target;
      const match = (c: { categoryId: CategoryId; subcategory: string }) => c.categoryId === change.from.categoryId && (change.from.subcategory === undefined || c.subcategory === change.from.subcategory);
      const txs = await db().transactions.where('categoryId').equals(change.from.categoryId).toArray();
      for (const t of txs.filter(match)) {
        await db().transactions.put(reassign(t, target));
        moved++;
      }
      for (const r of await db().recurring.toArray()) {
        const next: RecurringRule = {
          ...(match(r) ? { ...r, categoryId: target.categoryId, subcategory: target.subcategory } : r),
          changes: (r.changes ?? []).map((c) => (match(c) ? { ...c, categoryId: target.categoryId, subcategory: target.subcategory } : c)),
        };
        await db().recurring.put(next);
      }
    }
    await updateProfile(change.allocation ? { categories: change.categories, allocation: change.allocation } : { categories: change.categories });
    return moved;
  });
}

/** Añade una subcategoría a una categoría. `display`: nombre visible de cada clave, para no repetir. */
export async function addSubcategoryTo(id: CategoryId, name: string, display: (key: string) => string): Promise<{ ok: true; key: string } | { ok: false; error: SubcategoryProblem }> {
  return db().transaction('rw', db().settings, async () => {
    const p = await getProfile();
    const r = addSubcategory(p.categories, id, name, display);
    if (!r.ok) return r;
    await updateProfile({ categories: r.categories });
    return { ok: true as const, key: r.key };
  });
}
