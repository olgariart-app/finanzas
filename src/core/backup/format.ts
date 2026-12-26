// Formato del archivo de copia de seguridad: crear, comprobar y migrar.
// Lógica pura: no lee ni escribe en la base de datos.
import { isValidISODate } from '../dates';
import { normalizeProfile, OLD_DEFAULT_ANNUAL_GOAL } from '../profile';
import { ruleProblem } from '../recurring';
import { goalProblem } from '../goals';
import type { AppData, ISODateTime, Transaction } from '../types';
import { isLegacyBackup, fromLegacyBackup } from './legacy';

export const BACKUP_FORMAT = 'finanzas-backup';
export const BACKUP_FORMAT_VERSION = 1;
/** Versión de la estructura de datos. Sube cuando cambia el modelo (con su migración). */
export const SCHEMA_VERSION = 9; // 2: fijos y subcategorías propias · 3: objetivos de ahorro · 4: ahorro total · 5: fijos por confirmar y aportaciones vinculadas · 6: categorías editables · 7: fijos con fin · 8: fijos confirmados con retraso · 9: meta anual sin valor por defecto

export type Backup = {
  format: typeof BACKUP_FORMAT;
  formatVersion: number;
  schemaVersion: number;
  appVersion: string;
  exportedAt: ISODateTime;
  counts: { transactions: number; recurring?: number; goals?: number };
  checksum: string; // 'sha256:<hex>'
  data: AppData;
};

export type BackupSummary = {
  exportedAt: ISODateTime | null;
  transactions: number;
  sampleTransactions: number;
  recurring: number;
  goals: number;
  firstDate: string | null;
  lastDate: string | null;
  /** La copia viene de la primera versión de la app (un solo archivo HTML). */
  fromLegacy: boolean;
};

/** Motivos por los que se rechaza una copia (la interfaz los traduce). */
export type BackupError = 'notJson' | 'notBackup' | 'newerVersion' | 'incomplete' | 'corrupted' | 'invalidMovement' | 'duplicates' | 'invalidRule' | 'invalidGoal';

export type BackupCheck = { ok: true; data: AppData; summary: BackupSummary } | { ok: false; error: BackupError; detail?: string };

/** JSON con las claves ordenadas: el mismo contenido produce siempre el mismo texto. */
export function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(canonicalStringify).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).filter((k) => obj[k] !== undefined).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalStringify(obj[k])}`).join(',')}}`;
}

const byId = <T extends { id: string }>(rows: T[]) => [...rows].sort((a, b) => a.id.localeCompare(b.id));

/**
 * Ordena las filas por id para que el orden no cambie la suma de control. No completa nada:
 * la suma de control de una copia antigua se calcula con lo que llevaba el archivo.
 */
function sortRows(d: Partial<AppData>): Partial<AppData> {
  const out: Partial<AppData> = { ...d };
  if (d.transactions) out.transactions = byId(d.transactions);
  if (d.recurring) out.recurring = byId(d.recurring);
  if (d.goals) out.goals = byId(d.goals);
  return out;
}

/** Datos completos y ordenados en la estructura actual. */
export function normalizeData(d: Partial<AppData>): AppData {
  const goals = byId(d.goals ?? []);
  const ids = new Set(goals.map((g) => g.id));
  // Un movimiento que apunta a un objetivo que no está en la copia se queda sin vincular.
  const transactions = byId(d.transactions ?? []).map((t) => {
    if (t.goalId === undefined || ids.has(t.goalId)) return t;
    const { goalId: _drop, ...rest } = t;
    return rest;
  });
  const profile = normalizeProfile(d.profile);
  // Ningún movimiento se queda sin categoría: si la suya no está en el perfil, se recupera con
  // su id como nombre (no se pierde ni se reasigna nada sin que la persona lo decida).
  for (const t of [...transactions, ...byId(d.recurring ?? [])]) {
    let c = profile.categories.find((x) => x.id === t.categoryId);
    if (!c) {
      c = { id: t.categoryId, kind: t.type, name: t.categoryId, icon: null, color: null, isSaving: false, subcategories: [] };
      profile.categories.push(c);
      if (c.kind === 'gasto') profile.allocation[c.id] = 0;
    }
    if (!c.subcategories.some((s) => s.key === t.subcategory)) c.subcategories.push({ key: t.subcategory, name: null });
  }
  return { profile, transactions, recurring: byId(d.recurring ?? []), goals };
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const checksumOf = async (schemaVersion: number, data: Partial<AppData>) => `sha256:${await sha256Hex(canonicalStringify({ schemaVersion, data: sortRows(data) }))}`;

export async function buildBackup(data: AppData, appVersion: string, exportedAt: ISODateTime): Promise<Backup> {
  const normalized = normalizeData(data);
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: SCHEMA_VERSION,
    appVersion,
    exportedAt,
    counts: { transactions: normalized.transactions.length, recurring: normalized.recurring.length, goals: normalized.goals.length },
    checksum: await checksumOf(SCHEMA_VERSION, normalized),
    data: normalized,
  };
}

export function backupFileName(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `finanzas-copia-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
}

/** migrations[n] convierte datos de la versión n a la n + 1. */
const migrations: Record<number, (d: Partial<AppData>) => Partial<AppData>> = {
  // 1 → 2: ingresos y gastos fijos (ninguno) y subcategorías propias (ninguna).
  1: (d) => ({ ...d, recurring: d.recurring ?? [] }),
  // 2 → 3: objetivos de ahorro (ninguno).
  2: (d) => ({ ...d, goals: d.goals ?? [] }),
  // 3 → 4: ahorro total opcional en el perfil (no indicado).
  3: (d) => ({ ...d, profile: { ...d.profile!, savingsBalance: d.profile?.savingsBalance ?? null, savingsBalanceDate: d.profile?.savingsBalanceDate ?? null } }),
  // 4 → 5: meses omitidos de los fijos (ninguno). Los movimientos no cambian (goalId es opcional).
  4: (d) => ({ ...d, recurring: (d.recurring ?? []).map((r) => ({ ...r, skipped: Array.isArray(r.skipped) ? r.skipped : [] })) }),
  // 5 → 6: categorías como datos (las de serie + las subcategorías propias), preferencias
  // financieras y foto (por defecto), objetivos sin finalizar y fijos sin cambios de importe.
  5: (d) => ({
    ...d,
    profile: normalizeProfile(d.profile as Parameters<typeof normalizeProfile>[0]),
    goals: (d.goals ?? []).map((g) => ({ ...g, finishedAt: g.finishedAt ?? null })),
    recurring: (d.recurring ?? []).map((r) => ({ ...r, changes: Array.isArray(r.changes) ? r.changes : [] })),
  }),
  // 6 → 7: los fijos pueden dejar de repetirse desde un mes (ninguno tiene fin todavía).
  6: (d) => ({ ...d, recurring: (d.recurring ?? []).map((r) => ({ ...r, stopFrom: r.stopFrom ?? null })) }),
  // 7 → 8: los movimientos pueden llevar `confirmedLate` (opcional). Ninguno lo tiene todavía.
  7: (d) => d,
  // 8 → 9: la meta anual de 6000 € que la app ponía por defecto pasa a «sin meta» (0).
  8: (d) => (d.profile && d.profile.annualSavingsGoal === OLD_DEFAULT_ANNUAL_GOAL ? { ...d, profile: { ...d.profile, annualSavingsGoal: 0 } } : d),
};

export function migrate(data: Partial<AppData>, fromVersion: number): Partial<AppData> {
  let d = data;
  for (let v = fromVersion; v < SCHEMA_VERSION; v++) {
    const step = migrations[v];
    if (!step) throw new Error(`Falta la migración de la versión ${v}`);
    d = step(d);
  }
  return d;
}

/** Comprueba que un movimiento es válido. Devuelve el motivo si no lo es. */
export function transactionProblem(t: Transaction): string | null {
  if (!t || typeof t !== 'object') return 'no es un movimiento';
  if (typeof t.id !== 'string' || !t.id) return 'sin identificador';
  if (!isValidISODate(t.date)) return `fecha no válida (${String(t.date)})`;
  if (t.type !== 'gasto' && t.type !== 'ingreso') return 'tipo no válido';
  if (typeof t.categoryId !== 'string' || !t.categoryId) return 'categoría no válida';
  if (typeof t.subcategory !== 'string' || !t.subcategory) return 'sin subcategoría';
  if (!Number.isInteger(t.amount) || t.amount <= 0) return 'importe no válido';
  if (typeof t.description !== 'string') return 'descripción no válida';
  if (t.confirmedLate !== undefined && !isValidISODate(t.confirmedLate)) return 'fecha de confirmación no válida';
  return null;
}

/** Comprueba toda la copia antes de tocar nada. Admite copias de la primera versión. */
export async function checkBackup(text: string): Promise<BackupCheck> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'notJson' };
  }
  let data: AppData;
  let exportedAt: string | null = null;
  let fromLegacy = false;
  if (isLegacyBackup(raw)) {
    data = fromLegacyBackup(raw);
    fromLegacy = true;
  } else {
    const b = raw as Partial<Backup>;
    if (b?.format !== BACKUP_FORMAT) return { ok: false, error: 'notBackup' };
    if (typeof b.schemaVersion !== 'number' || b.schemaVersion > SCHEMA_VERSION)
      return { ok: false, error: 'newerVersion' };
    if (!b.data || !Array.isArray(b.data.transactions)) return { ok: false, error: 'incomplete' };
    const expected = await checksumOf(b.schemaVersion, b.data);
    if (b.checksum !== expected) return { ok: false, error: 'corrupted' };
    data = normalizeData(migrate(b.data, b.schemaVersion));
    exportedAt = b.exportedAt ?? null;
  }
  const ids = new Set<string>();
  for (const t of data.transactions) {
    const p = transactionProblem(t);
    if (p) return { ok: false, error: 'invalidMovement', detail: p };
    if (ids.has(t.id)) return { ok: false, error: 'duplicates' };
    ids.add(t.id);
  }
  for (const r of data.recurring) {
    const p = ruleProblem(r);
    if (p) return { ok: false, error: 'invalidRule', detail: p };
  }
  const goalIds = new Set<string>();
  for (const g of data.goals) {
    const p = goalProblem(g);
    if (p) return { ok: false, error: 'invalidGoal', detail: p };
    if (goalIds.has(g.id)) return { ok: false, error: 'duplicates' };
    goalIds.add(g.id);
  }
  const dates = data.transactions.map((t) => t.date).sort();
  return {
    ok: true,
    data: normalizeData(data),
    summary: {
      exportedAt,
      transactions: data.transactions.length,
      sampleTransactions: data.transactions.filter((t) => t.isSample).length,
      recurring: data.recurring.filter((r) => r.active).length,
      goals: data.goals.length,
      firstDate: dates[0] ?? null,
      lastDate: dates.at(-1) ?? null,
      fromLegacy,
    },
  };
}

