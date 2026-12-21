// Categorías y subcategorías (editables por la persona desde la 0.12), repartos predefinidos.
//
// Las categorías se guardan en el perfil. Las de serie conservan su id ('nec', 'oci', 'for',
// 'sal', 'aho', 'inv' y 'ing') y su nombre traducido mientras no se renombren. Un movimiento
// guarda el id de su categoría y la clave de su subcategoría: renombrar no toca los movimientos.
import type { Allocation, CategoryDef, CategoryId, SubcategoryDef } from './types';

const subs = (...keys: string[]): SubcategoryDef[] => keys.map((key) => ({ key, name: null }));

/** Categorías de serie (en este orden). La 0.12 movió «Ropa» a Necesidades, añadió «Mascota» y quitó «Hogar». */
export const DEFAULT_CATEGORIES: readonly CategoryDef[] = [
  { id: 'nec', kind: 'gasto', name: null, icon: null, color: null, isSaving: false, subcategories: subs('Alquiler', 'Súper', 'Suministros', 'Internet y móvil', 'Transporte', 'Seguros', 'Ropa', 'Mascota', 'Otros') },
  { id: 'oci', kind: 'gasto', name: null, icon: null, color: null, isSaving: false, subcategories: subs('Restaurantes', 'Viajes', 'Suscripciones', 'Planes', 'Regalos', 'Caprichos') },
  { id: 'for', kind: 'gasto', name: null, icon: null, color: null, isSaving: false, subcategories: subs('Cursos', 'Libros', 'Idiomas', 'Material') },
  { id: 'sal', kind: 'gasto', name: null, icon: null, color: null, isSaving: false, subcategories: subs('Mutua', 'Farmacia', 'Deporte', 'Cuidado personal') },
  { id: 'aho', kind: 'gasto', name: null, icon: null, color: null, isSaving: true, subcategories: subs('Fondo emergencia', 'Hucha', 'Objetivo') },
  { id: 'inv', kind: 'gasto', name: null, icon: null, color: null, isSaving: true, subcategories: subs('Fondos', 'Acciones', 'Plan pensiones', 'Cripto') },
  { id: 'ing', kind: 'ingreso', name: null, icon: null, color: null, isSaving: false, subcategories: subs('Salario', 'Extra', 'Ahorros') },
];

export const BUILTIN_IDS: readonly string[] = DEFAULT_CATEGORIES.map((c) => c.id);
export const isBuiltin = (id: CategoryId) => BUILTIN_IDS.includes(id);

/** Aportaciones a objetivos (gasto «Objetivos › Objetivo») y retiradas (ingreso «Ahorros»). */
export const GOAL_CONTRIBUTION = { categoryId: 'aho', subcategory: 'Objetivo' };
export const GOAL_WITHDRAWAL = { categoryId: 'ing', subcategory: 'Ahorros' };
/** Categorías y subcategorías que no se pueden borrar (los objetivos dependen de ellas). */
export const REQUIRED: readonly { categoryId: string; subcategory: string }[] = [GOAL_CONTRIBUTION, GOAL_WITHDRAWAL];
export const isRequiredCategory = (id: CategoryId) => REQUIRED.some((r) => r.categoryId === id);
export const isRequiredSub = (id: CategoryId, key: string) => REQUIRED.some((r) => r.categoryId === id && r.subcategory === key);

/** El movimiento puede ir a un objetivo: aportación (gasto) o retirada (ingreso). */
export const isGoalMovement = (categoryId: CategoryId, subcategory: string): boolean =>
  (categoryId === GOAL_CONTRIBUTION.categoryId && subcategory === GOAL_CONTRIBUTION.subcategory) || (categoryId === GOAL_WITHDRAWAL.categoryId && subcategory === GOAL_WITHDRAWAL.subcategory);

/** Copia nueva de las categorías de serie. */
export const defaultCategories = (): CategoryDef[] => DEFAULT_CATEGORIES.map((c) => ({ ...c, subcategories: c.subcategories.map((s) => ({ ...s })) }));

export const findCategory = (cats: readonly CategoryDef[], id: CategoryId): CategoryDef | undefined => cats.find((c) => c.id === id);
export const expenseCategories = (cats: readonly CategoryDef[]) => cats.filter((c) => c.kind === 'gasto');
export const incomeCategories = (cats: readonly CategoryDef[]) => cats.filter((c) => c.kind === 'ingreso');
/** Ahorro e inversión: dinero que se aparta, no que se consume. */
export const isSavingCategory = (cats: readonly CategoryDef[], id: CategoryId): boolean => !!findCategory(cats, id)?.isSaving;

/** Claves de las subcategorías de una categoría, en su orden. */
export const subcategoriesOf = (cats: readonly CategoryDef[], id: CategoryId): string[] => findCategory(cats, id)?.subcategories.map((s) => s.key) ?? [];

export const MAX_SUBCATEGORY = 24;
export const MAX_CATEGORY_NAME = 24;

export type SubcategoryProblem = 'nameRequired' | 'nameTooLong' | 'nameExists';

/**
 * Comprueba el nombre de una subcategoría nueva o renombrada en una categoría. `ignoreKey`: la que
 * se está renombrando. `display`: nombre visible de cada clave (traducido), para no repetir.
 */
export function subcategoryProblem(cats: readonly CategoryDef[], id: CategoryId, name: string, display: (key: string) => string = (k) => k, ignoreKey?: string): SubcategoryProblem | null {
  const n = name.trim();
  if (!n) return 'nameRequired';
  if (n.length > MAX_SUBCATEGORY) return 'nameTooLong';
  const low = n.toLocaleLowerCase();
  const list = findCategory(cats, id)?.subcategories ?? [];
  if (list.some((s) => s.key !== ignoreKey && ((s.name ?? display(s.key)).toLocaleLowerCase() === low || s.key.toLocaleLowerCase() === low))) return 'nameExists';
  return null;
}

export const ALLOCATION_PRESETS: Record<'excel' | 'regla503020', Allocation> = {
  /** El reparto del Excel de referencia. */
  excel: { nec: 40, oci: 20, for: 10, sal: 10, aho: 10, inv: 10 },
  /** 50 % necesidades, 30 % deseos, 20 % ahorro. */
  regla503020: { nec: 50, oci: 25, for: 5, sal: 0, aho: 10, inv: 10 },
};

export const DEFAULT_ALLOCATION: Allocation = ALLOCATION_PRESETS.excel;

/** Aplica un reparto predefinido a las categorías de gasto actuales (las nuevas, a 0 %). */
export const presetFor = (cats: readonly CategoryDef[], preset: Allocation): Allocation =>
  Object.fromEntries(expenseCategories(cats).map((c) => [c.id, preset[c.id] ?? 0]));

export function allocationTotal(a: Allocation, cats?: readonly CategoryDef[]): number {
  const ids = cats ? expenseCategories(cats).map((c) => c.id) : Object.keys(a);
  return ids.reduce((s, id) => s + (a[id] ?? 0), 0);
}
