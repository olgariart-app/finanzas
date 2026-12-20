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
  /** Movimiento creado por un ingreso o gasto fijo (id de la regla). */
  recurringId?: string;
  /**
   * Objetivo de ahorro al que va este dinero. Un gasto «Ahorro › Objetivo» es una aportación
   * y un ingreso «Ingreso › Ahorros» es una retirada. El movimiento es la única operación:
   * el objetivo suma lo que le aportan sus movimientos (ver decisión 32).
   */
  goalId?: string;
};

/** Mes en formato AAAA-MM. */
export type MonthKey = string;

/**
 * Ingreso o gasto fijo: se registra solo cada mes el mismo día (el último día del mes si
 * ese mes es más corto). Cada mes genera un movimiento normal, que se puede editar o borrar.
 */
export type RecurringRule = {
  id: string;
  type: TransactionType;
  categoryId: CategoryId;
  subcategory: string;
  amount: Cents;
  description: string;
  dayOfMonth: number; // 1 a 31
  startMonth: MonthKey;
  /**
   * Hasta la 0.10 los fijos se apuntaban solos: último mes que se apuntó así. Esos meses ya
   * cuentan como hechos. Desde la 0.11 cada mes queda pendiente hasta confirmarlo.
   */
  generatedThrough: MonthKey | null;
  /** Meses que no se produjeron y se han quitado de pendientes («Omitir este mes»). */
  skipped?: MonthKey[];
  active: boolean;
  createdAt: ISODateTime;
};

/** Porcentaje de los ingresos que se asigna a cada partida (suma 100). */
export type Allocation = Record<BucketId, number>;

export type Profile = {
  name: string;
  monthlyIncome: Cents; // ingreso previsto, se usa si aún no hay ingresos registrados
  annualSavingsGoal: Cents;
  allocation: Allocation;
  /** Subcategorías añadidas por la persona, por categoría. */
  customSubcategories: Partial<Record<CategoryId, string[]>>;
  /**
   * Todo el dinero ahorrado (cuentas, hucha, inversiones…), opcional y escrito a mano. Es solo
   * informativo: no crea movimientos ni cuenta como dinero disponible. null = no indicado.
   */
  savingsBalance: Cents | null;
  /** Día en que se indicó por última vez. */
  savingsBalanceDate: ISODate | null;
};

/** Icono de un objetivo de ahorro (nombre de un icono lineal de la interfaz). */
export type GoalIcon = 'piggy-bank' | 'plane' | 'house' | 'car' | 'graduation-cap' | 'heart-pulse' | 'gift' | 'laptop' | 'umbrella' | 'sparkles';

/**
 * Objetivo de ahorro. Lo ahorrado = `saved` (lo que ya tenía) + aportaciones − retiradas, que
 * son movimientos con su `goalId`. Así cada euro existe una sola vez.
 */
export type SavingsGoal = {
  id: string;
  name: string;
  icon: GoalIcon;
  target: Cents;
  /** Lo que ya tenía ahorrado al crearlo (o ajustado a mano). Las aportaciones van aparte, como movimientos. */
  saved: Cents;
  /** Fecha límite opcional. */
  targetDate: ISODate | null;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
};

/** Todo lo que guarda la app y lo que va en una copia de seguridad. */
export type AppData = {
  transactions: Transaction[];
  recurring: RecurringRule[];
  goals: SavingsGoal[];
  profile: Profile;
};

/** Periodo de análisis: un año entero o un mes (0 = enero). */
export type Period = { year: number; month?: number };
