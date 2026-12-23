// Modelo de datos de la app. Lógica pura: sin React, sin base de datos, sin navegador.

/** Importe en céntimos de euro (entero). Ver docs/DECISIONES.md, decisión 4. */
export type Cents = number;
/** Fecha local en formato AAAA-MM-DD. */
export type ISODate = string;
/** Fecha y hora en formato ISO 8601. */
export type ISODateTime = string;

export type TransactionType = 'gasto' | 'ingreso';

/**
 * Id de una categoría. Las de serie: 'nec', 'oci', 'for', 'sal', 'aho' (Objetivos), 'inv' y
 * 'ing'; las creadas por la persona, 'c-…'. Desde la 0.12 las categorías son datos del perfil.
 */
export type CategoryId = string;
/** Categoría de gasto (partida del presupuesto). */
export type BucketId = CategoryId;

export type SubcategoryDef = {
  /** Lo que se guarda en los movimientos. No cambia al renombrar. */
  key: string;
  /** Nombre puesto por la persona; null = el de serie (traducido) o la propia clave. */
  name: string | null;
};

export type CategoryDef = {
  id: CategoryId;
  kind: TransactionType;
  /** Nombre puesto por la persona; null = el de serie, traducido. */
  name: string | null;
  /** Icono lineal de la interfaz; null = el de serie. */
  icon: string | null;
  /** Color sólido (#rrggbb); null = el de serie. */
  color: string | null;
  /** Dinero que se aparta (Objetivos, Inversión): cuenta aparte del consumo. */
  isSaving: boolean;
  subcategories: SubcategoryDef[];
};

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
  /**
   * Fijo confirmado en un mes posterior al suyo (arrastrado): día en que se confirmó. El
   * movimiento cuenta en su mes original (su `date`); esto solo deja constancia del retraso.
   */
  confirmedLate?: ISODate;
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
  /**
   * Deja de repetirse desde este mes (incluido): ese mes y los siguientes ya no quedan
   * pendientes. null = sigue repitiéndose. Los meses anteriores y lo confirmado no cambian.
   */
  stopFrom?: MonthKey | null;
  /**
   * Cambios de configuración desde un mes (0.12): cada uno vale desde `fromMonth` hasta el
   * siguiente. Antes del primero, los campos de la regla. Así un cambio de importe en julio no
   * toca enero-junio ni los movimientos ya confirmados.
   */
  changes?: RecurringChange[];
  active: boolean;
  createdAt: ISODateTime;
};

export type RecurringChange = {
  fromMonth: MonthKey;
  categoryId: CategoryId;
  subcategory: string;
  amount: Cents;
  description: string;
  dayOfMonth: number;
};

/** Porcentaje de los ingresos que se asigna a cada categoría de gasto (suma 100). */
export type Allocation = Record<CategoryId, number>;

export type Currency = 'EUR' | 'USD' | 'GBP' | 'CHF';
/** Formato de las fechas: según el idioma o numérico. */
export type DateFormat = 'auto' | 'dmy' | 'mdy' | 'ymd';

export type Profile = {
  name: string;
  monthlyIncome: Cents; // ingreso previsto, se usa si aún no hay ingresos registrados
  annualSavingsGoal: Cents;
  allocation: Allocation;
  /** Categorías de gasto e ingreso, en su orden (0.12; antes eran fijas). */
  categories: CategoryDef[];
  /** Foto de perfil reducida (data URL JPEG); null = iniciales. */
  avatar: string | null;
  currency: Currency;
  /** Día en que empieza el mes financiero (1-28). Cambiarlo no toca las fechas de los movimientos. */
  monthStartDay: number;
  /** 1 = lunes, 0 = domingo. */
  weekStartsOn: 0 | 1;
  dateFormat: DateFormat;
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
  /** Finalizado («Conseguido»): deja de estar entre los activos y conserva su historial. */
  finishedAt?: ISODate | null;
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

/**
 * Periodo de análisis: un año entero o un mes (0 = enero). `startDay`: día en que empieza el
 * mes financiero (1 por defecto: meses naturales).
 */
export type Period = { year: number; month?: number; startDay?: number };
