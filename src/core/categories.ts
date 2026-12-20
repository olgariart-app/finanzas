// Partidas del presupuesto, subcategorías y repartos predefinidos.
import type { Allocation, BucketId, CategoryId } from './types';

export type Bucket = {
  id: BucketId;
  /** Nombre interno en español (para documentación y CSV de depuración); la interfaz usa la traducción por id. */
  name: string;
  subcategories: string[];
  /** Ahorro e inversión: dinero que se aparta, no que se consume. */
  isSaving: boolean;
};

export const BUCKETS: readonly Bucket[] = [
  { id: 'nec', name: 'Necesidades', isSaving: false, subcategories: ['Alquiler', 'Súper', 'Suministros', 'Internet y móvil', 'Transporte', 'Seguros', 'Hogar', 'Otros'] },
  { id: 'oci', name: 'Ocio y extras', isSaving: false, subcategories: ['Restaurantes', 'Viajes', 'Ropa', 'Suscripciones', 'Planes', 'Regalos', 'Caprichos'] },
  { id: 'for', name: 'Formación', isSaving: false, subcategories: ['Cursos', 'Libros', 'Idiomas', 'Material'] },
  { id: 'sal', name: 'Salud', isSaving: false, subcategories: ['Mutua', 'Farmacia', 'Deporte', 'Cuidado personal'] },
  { id: 'aho', name: 'Ahorro', isSaving: true, subcategories: ['Fondo emergencia', 'Hucha', 'Objetivo'] },
  { id: 'inv', name: 'Inversión', isSaving: true, subcategories: ['Fondos', 'Acciones', 'Plan pensiones', 'Cripto'] },
];

export const INCOME_CATEGORY = { id: 'ing' as const, name: 'Ingreso', subcategories: ['Salario', 'Extra', 'Ahorros'] };

/** Subcategoría de las aportaciones a objetivos (gasto en Ahorro) y de las retiradas (ingreso). */
export const GOAL_CONTRIBUTION = { categoryId: 'aho' as const, subcategory: 'Objetivo' };
export const GOAL_WITHDRAWAL = { categoryId: 'ing' as const, subcategory: 'Ahorros' };

/** El movimiento puede ir a un objetivo: aportación (gasto) o retirada (ingreso). */
export const isGoalMovement = (categoryId: CategoryId, subcategory: string): boolean =>
  (categoryId === GOAL_CONTRIBUTION.categoryId && subcategory === GOAL_CONTRIBUTION.subcategory) || (categoryId === GOAL_WITHDRAWAL.categoryId && subcategory === GOAL_WITHDRAWAL.subcategory);

export const BUCKET_IDS: readonly BucketId[] = BUCKETS.map((b) => b.id);

export function bucketById(id: BucketId): Bucket {
  const b = BUCKETS.find((x) => x.id === id);
  if (!b) throw new Error(`Partida desconocida: ${id}`);
  return b;
}

export function categoryName(id: CategoryId): string {
  return id === 'ing' ? INCOME_CATEGORY.name : bucketById(id).name;
}

/** Subcategorías de una categoría: las de siempre y, después, las añadidas por la persona. */
export function subcategoriesOf(id: CategoryId, custom?: Partial<Record<CategoryId, string[]>>): string[] {
  const base = id === 'ing' ? INCOME_CATEGORY.subcategories : bucketById(id).subcategories;
  return [...base, ...(custom?.[id] ?? [])];
}

export const MAX_SUBCATEGORY = 24;

export type SubcategoryProblem = 'nameRequired' | 'nameTooLong' | 'nameExists';

/** Comprueba el nombre de una subcategoría nueva. Devuelve el motivo (código) si no vale. */
export function customSubcategoryProblem(id: CategoryId, name: string, custom?: Partial<Record<CategoryId, string[]>>): SubcategoryProblem | null {
  const n = name.trim();
  if (!n) return 'nameRequired';
  if (n.length > MAX_SUBCATEGORY) return 'nameTooLong';
  if (subcategoriesOf(id, custom).some((s) => s.toLocaleLowerCase('es') === n.toLocaleLowerCase('es'))) return 'nameExists';
  return null;
}

export function isSavingCategory(id: CategoryId): boolean {
  return id !== 'ing' && bucketById(id).isSaving;
}

export const ALLOCATION_PRESETS: Record<'excel' | 'regla503020', Allocation> = {
  /** El reparto del Excel de referencia. */
  excel: { nec: 40, oci: 20, for: 10, sal: 10, aho: 10, inv: 10 },
  /** 50 % necesidades, 30 % deseos, 20 % ahorro. */
  regla503020: { nec: 50, oci: 25, for: 5, sal: 0, aho: 10, inv: 10 },
};

export const DEFAULT_ALLOCATION: Allocation = ALLOCATION_PRESETS.excel;

export function allocationTotal(a: Allocation): number {
  return BUCKET_IDS.reduce((s, id) => s + (a[id] ?? 0), 0);
}
