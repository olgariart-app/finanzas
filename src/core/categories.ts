// Partidas del presupuesto, subcategorías y repartos predefinidos.
import type { Allocation, BucketId, CategoryId } from './types';

export type Bucket = {
  id: BucketId;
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

export const INCOME_CATEGORY = { id: 'ing' as const, name: 'Ingreso', subcategories: ['Salario', 'Extra', 'Freelance', 'Otros'] };

export const BUCKET_IDS: readonly BucketId[] = BUCKETS.map((b) => b.id);

export function bucketById(id: BucketId): Bucket {
  const b = BUCKETS.find((x) => x.id === id);
  if (!b) throw new Error(`Partida desconocida: ${id}`);
  return b;
}

export function categoryName(id: CategoryId): string {
  return id === 'ing' ? INCOME_CATEGORY.name : bucketById(id).name;
}

export function subcategoriesOf(id: CategoryId): string[] {
  return id === 'ing' ? INCOME_CATEGORY.subcategories : bucketById(id).subcategories;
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
