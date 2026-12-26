// Cambios en las categorías y subcategorías (administrador de Perfil). Lógica pura: devuelve
// las categorías y el reparto nuevos y, cuando hay que mover movimientos, a dónde. Nunca toca
// las fechas ni los importes de los movimientos.
import { MAX_CATEGORY_NAME, findCategory, isRequiredCategory, isRequiredSub, subcategoryProblem, type SubcategoryProblem } from './categories';
import type { Allocation, CategoryDef, CategoryId, Transaction, TransactionType } from './types';

export type CategoryProblem = 'nameRequired' | 'nameTooLong' | 'nameExists' | 'required' | 'targetRequired';

/** Colores sólidos que se ofrecen para las categorías (paleta de la app). */
export const CATEGORY_COLORS = ['#4ECDC0', '#7DDBA9', '#8DB6FF', '#FF9E8C', '#FFD36E', '#BCA7FF', '#FF9EC4', '#78D6CC', '#F4A261', '#9AA5B1'] as const;
/** Iconos lineales que se ofrecen (los mismos de la app; sin emojis). */
export const CATEGORY_ICONS = ['house', 'utensils', 'graduation-cap', 'heart-pulse', 'piggy-bank', 'trending-up', 'wallet', 'car', 'plane', 'gift', 'shopping-bag', 'paw-print', 'shirt', 'sparkles', 'laptop', 'umbrella'] as const;

export function categoryNameProblem(cats: readonly CategoryDef[], name: string, display: (c: CategoryDef) => string, ignoreId?: CategoryId): CategoryProblem | null {
  const n = name.trim();
  if (!n) return 'nameRequired';
  if (n.length > MAX_CATEGORY_NAME) return 'nameTooLong';
  if (cats.some((c) => c.id !== ignoreId && display(c).toLocaleLowerCase() === n.toLocaleLowerCase())) return 'nameExists';
  return null;
}

/** Categoría nueva (al final de las de su tipo); en el reparto empieza con 0 %. */
export function addCategory(cats: readonly CategoryDef[], allocation: Allocation, input: { id: CategoryId; kind: TransactionType; name: string; icon: string; color: string }): { categories: CategoryDef[]; allocation: Allocation } {
  const cat: CategoryDef = { id: input.id, kind: input.kind, name: input.name.trim(), icon: input.icon, color: input.color, isSaving: false, subcategories: [{ key: 'Otros', name: null }] };
  // Detrás de la última de su tipo, para que las de gasto e ingreso no se mezclen.
  const last = cats.map((c) => c.kind).lastIndexOf(input.kind);
  const categories = [...cats.slice(0, last + 1), cat, ...cats.slice(last + 1)];
  return { categories, allocation: input.kind === 'gasto' ? { ...allocation, [input.id]: 0 } : { ...allocation } };
}

export const updateCategory = (cats: readonly CategoryDef[], id: CategoryId, patch: Partial<Pick<CategoryDef, 'name' | 'icon' | 'color'>>): CategoryDef[] =>
  cats.map((c) => (c.id === id ? { ...c, ...patch } : c));

/** Mueve una categoría una posición arriba (−1) o abajo (+1) entre las de su tipo. */
export function moveCategory(cats: readonly CategoryDef[], id: CategoryId, dir: -1 | 1): CategoryDef[] {
  const list = [...cats];
  const i = list.findIndex((c) => c.id === id);
  if (i < 0) return list;
  let j = i + dir;
  while (j >= 0 && j < list.length && list[j].kind !== list[i].kind) j += dir;
  if (j < 0 || j >= list.length) return list;
  [list[i], list[j]] = [list[j], list[i]];
  return list;
}

export type Reassign = { categoryId: CategoryId; subcategory: string };

/**
 * Borra una categoría. Sus movimientos (y fijos) pasan a `target`, que es obligatorio si los hay.
 * Su porcentaje del reparto se suma al de la categoría de destino.
 */
export function deleteCategory(cats: readonly CategoryDef[], allocation: Allocation, id: CategoryId, hasMovements: boolean, target: Reassign | null): { ok: true; categories: CategoryDef[]; allocation: Allocation } | { ok: false; error: CategoryProblem } {
  if (isRequiredCategory(id)) return { ok: false, error: 'required' };
  if (hasMovements && (!target || target.categoryId === id || !findCategory(cats, target.categoryId)?.subcategories.some((s) => s.key === target.subcategory))) return { ok: false, error: 'targetRequired' };
  const { [id]: pct = 0, ...rest } = allocation;
  const next: Allocation = { ...rest };
  if (target && findCategory(cats, target.categoryId)?.kind === 'gasto') next[target.categoryId] = (next[target.categoryId] ?? 0) + pct;
  return { ok: true, categories: cats.filter((c) => c.id !== id), allocation: next };
}

export function addSubcategory(cats: readonly CategoryDef[], id: CategoryId, name: string, display: (key: string) => string): { ok: true; categories: CategoryDef[]; key: string } | { ok: false; error: SubcategoryProblem } {
  const problem = subcategoryProblem(cats, id, name, display);
  if (problem) return { ok: false, error: problem };
  const key = name.trim();
  return { ok: true, key, categories: cats.map((c) => (c.id === id ? { ...c, subcategories: [...c.subcategories, { key, name: null }] } : c)) };
}

/** Renombra (solo el nombre visible): los movimientos siguen con su clave y no cambian. */
export function renameSubcategory(cats: readonly CategoryDef[], id: CategoryId, key: string, name: string, display: (key: string) => string): { ok: true; categories: CategoryDef[] } | { ok: false; error: SubcategoryProblem } {
  const problem = subcategoryProblem(cats, id, name, display, key);
  if (problem) return { ok: false, error: problem };
  const n = name.trim();
  return { ok: true, categories: cats.map((c) => (c.id === id ? { ...c, subcategories: c.subcategories.map((s) => (s.key === key ? { ...s, name: n === display(key) ? null : n } : s)) } : c)) };
}

export function moveSubcategoryInList(cats: readonly CategoryDef[], id: CategoryId, key: string, dir: -1 | 1): CategoryDef[] {
  return cats.map((c) => {
    if (c.id !== id) return c;
    const list = [...c.subcategories];
    const i = list.findIndex((s) => s.key === key);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return c;
    [list[i], list[j]] = [list[j], list[i]];
    return { ...c, subcategories: list };
  });
}

/** Lleva una subcategoría a otra posición de su lista (arrastrar y soltar). */
export function moveSubcategoryToIndex(cats: readonly CategoryDef[], id: CategoryId, key: string, index: number): CategoryDef[] {
  return cats.map((c) => {
    if (c.id !== id) return c;
    const list = [...c.subcategories];
    const i = list.findIndex((s) => s.key === key);
    if (i < 0) return c;
    const [item] = list.splice(i, 1);
    list.splice(Math.max(0, Math.min(list.length, index)), 0, item);
    return { ...c, subcategories: list };
  });
}

/**
 * Pasa una subcategoría a otra categoría del mismo tipo. Los movimientos antiguos no cambian:
 * siguen en su categoría con su subcategoría (se ven igual que antes).
 */
export function moveSubcategoryTo(cats: readonly CategoryDef[], from: CategoryId, key: string, to: CategoryId): { ok: true; categories: CategoryDef[] } | { ok: false; error: SubcategoryProblem | 'required' } {
  if (isRequiredSub(from, key)) return { ok: false, error: 'required' };
  const src = findCategory(cats, from)?.subcategories.find((s) => s.key === key);
  if (!src) return { ok: false, error: 'nameRequired' };
  if (findCategory(cats, to)?.subcategories.some((s) => s.key === key)) return { ok: false, error: 'nameExists' };
  return { ok: true, categories: cats.map((c) => (c.id === from ? { ...c, subcategories: c.subcategories.filter((s) => s.key !== key) } : c.id === to ? { ...c, subcategories: [...c.subcategories, src] } : c)) };
}

/** Quita una subcategoría de la lista. `target`: a dónde van sus movimientos (null = se quedan como están). */
export function deleteSubcategory(cats: readonly CategoryDef[], id: CategoryId, key: string): { ok: true; categories: CategoryDef[] } | { ok: false; error: 'required' | 'lastOne' } {
  if (isRequiredSub(id, key)) return { ok: false, error: 'required' };
  const c = findCategory(cats, id);
  if (c && c.subcategories.length <= 1) return { ok: false, error: 'lastOne' };
  return { ok: true, categories: cats.map((x) => (x.id === id ? { ...x, subcategories: x.subcategories.filter((s) => s.key !== key) } : x)) };
}

/** Movimientos que habría que reasignar (los de una categoría, o de una subcategoría suya). */
export const movementsOf = (txs: readonly Transaction[], id: CategoryId, key?: string) => txs.filter((t) => t.categoryId === id && (key === undefined || t.subcategory === key));

/** Aplica una reasignación a un movimiento (solo categoría y subcategoría). */
export const reassign = (t: Transaction, target: Reassign): Transaction => ({ ...t, categoryId: target.categoryId, subcategory: target.subcategory });
