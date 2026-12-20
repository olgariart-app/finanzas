// Modelo de datos de la app. Lógica pura: sin React, sin base de datos, sin navegador.

/** Importe en céntimos de euro (entero). Ver docs/DECISIONES.md, decisión 4. */
export type Cents = number;
/** Fecha local en formato AAAA-MM-DD. */
export type ISODate = string;
/** Fecha y hora en formato ISO 8601. */
export type ISODateTime = string;

export type TransactionType = 'gasto' | 'ingreso';

/** Partidas del presupuesto (las del Excel de referencia). */
export type BucketId = 'nec' | 'oci' | 'for' | 'sal' | 'aho' | 'inv';
/** Categoría de un movimiento: una partida de gasto o los ingresos. */
export type CategoryId = BucketId | 'ing';

export type Transaction = {
  id: string;
  date: ISODate;
  type: TransactionType;
  categoryId: CategoryId;
  subcategory: string;
  amount: Cents; // siempre positivo; el tipo indica si entra o sale
  description: string;
  createdAt: ISODateTime;
  /** Movimiento de los datos de ejemplo (se pueden borrar todos de una vez). */
  isSample?: boolean;
};

/** Porcentaje de los ingresos que se asigna a cada partida (suma 100). */
export type Allocation = Record<BucketId, number>;

export type Profile = {
  name: string;
  monthlyIncome: Cents; // ingreso previsto, se usa si aún no hay ingresos registrados
  annualSavingsGoal: Cents;
  allocation: Allocation;
};

/** Todo lo que guarda la app y lo que va en una copia de seguridad. */
export type AppData = {
  transactions: Transaction[];
  profile: Profile;
};

/** Periodo de análisis: un año entero o un mes (0 = enero). */
export type Period = { year: number; month?: number };
