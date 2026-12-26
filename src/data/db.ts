// Base de datos local (IndexedDB, mediante Dexie). Es lo único que sabe dónde se guardan
// los datos; el resto de la app usa los repositorios y servicios de esta carpeta.
import Dexie, { type Table } from 'dexie';
import { normalizeProfile, OLD_DEFAULT_ANNUAL_GOAL } from '../core/profile';
import type { Profile, RecurringRule, SavingsGoal, Transaction } from '../core/types';
import type { Backup } from '../core/backup/format';

/** Ajustes guardados por clave. De momento solo el perfil. */
export type SettingRow = { key: 'profile'; value: Profile };

/** Datos internos del dispositivo que no van en la copia (si ya se cargaron los ejemplos…). */
export type MetaRow = { key: string; value: unknown };

/** Instantánea interna para poder deshacer importaciones, borrados y cambios de estructura. */
export type Snapshot = {
  id?: number;
  createdAt: string;
  reason: 'diaria' | 'antes-de-importar' | 'antes-de-borrar' | 'antes-de-deshacer';
  backup: Backup;
};

export const DB_NAME = 'finanzas';

export class AppDB extends Dexie {
  transactions!: Table<Transaction, string>;
  recurring!: Table<RecurringRule, string>;
  goals!: Table<SavingsGoal, string>;
  settings!: Table<SettingRow, string>;
  meta!: Table<MetaRow, string>;
  snapshots!: Table<Snapshot, number>;

  constructor(name = DB_NAME) {
    super(name);
    // Versión 1 de la estructura. Los cambios futuros se añaden como version(2)…, con su
    // migración (.upgrade) y la del formato de copia; nunca se modifica una versión publicada.
    this.version(1).stores({
      transactions: 'id, date, type, categoryId', // isSample no se indexa: IndexedDB no admite booleanos como clave
      settings: 'key',
      meta: 'key',
      snapshots: '++id, createdAt, reason',
    });
    // Versión 2: ingresos y gastos fijos (tabla nueva y vacía) y subcategorías propias en el
    // perfil. Los movimientos no cambian; el perfil se completa con la lista vacía.
    this.version(2)
      .stores({ recurring: 'id' })
      .upgrade((tx) =>
        tx
          .table('settings')
          .toCollection()
          .modify((row: SettingRow) => {
            const v = row.value as Profile & { customSubcategories?: unknown };
            if (row.key === 'profile' && !v.customSubcategories) v.customSubcategories = {};
          }),
      );
    // Versión 3: objetivos de ahorro (tabla nueva y vacía). Nada más cambia.
    this.version(3).stores({ goals: 'id' });
    // Versión 4: ahorro total opcional en el perfil. Las tablas no cambian; el perfil guardado
    // se completa con «no indicado» (null). Nada más se toca.
    this.version(4)
      .stores({})
      .upgrade((tx) =>
        tx
          .table('settings')
          .toCollection()
          .modify((row: SettingRow) => {
            if (row.key !== 'profile') return;
            if (row.value.savingsBalance === undefined) row.value.savingsBalance = null;
            if (row.value.savingsBalanceDate === undefined) row.value.savingsBalanceDate = null;
          }),
      );
    // Versión 5: los fijos esperan confirmación y se pueden omitir meses (lista vacía al
    // migrar) y las aportaciones a objetivos son movimientos con `goalId` (campo opcional, los
    // movimientos guardados no cambian). Se indexa goalId para ver el historial de un objetivo.
    this.version(5)
      .stores({ transactions: 'id, date, type, categoryId, goalId' })
      .upgrade((tx) =>
        tx
          .table('recurring')
          .toCollection()
          .modify((r: RecurringRule) => {
            if (!Array.isArray(r.skipped)) r.skipped = [];
          }),
      );
    // Versión 6: las categorías pasan a ser datos del perfil (las de serie, con Ropa y Mascota
    // en Necesidades y sin Hogar, más las subcategorías propias que hubiera) y se añaden las
    // preferencias financieras y la foto con sus valores por defecto. Los objetivos pueden
    // finalizarse (ninguno lo está) y los fijos guardan sus cambios de importe (ninguno).
    // Ningún movimiento cambia: los antiguos de «Hogar» siguen con su subcategoría.
    this.version(6)
      .stores({})
      .upgrade(async (tx) => {
        await tx
          .table('settings')
          .toCollection()
          .modify((row: SettingRow) => {
            if (row.key !== 'profile') return;
            const next = normalizeProfile(row.value as Parameters<typeof normalizeProfile>[0]);
            row.value = next;
          });
        await tx
          .table('goals')
          .toCollection()
          .modify((g: SavingsGoal) => {
            if (g.finishedAt === undefined) g.finishedAt = null;
          });
        await tx
          .table('recurring')
          .toCollection()
          .modify((r: RecurringRule) => {
            if (!Array.isArray(r.changes)) r.changes = [];
          });
      });

    // Versión 7 (0.13): los fijos pueden dejar de repetirse desde un mes. Ninguno tiene fin
    // todavía (los parados de antes siguen parados con `active: false`). Nada más cambia.
    this.version(7)
      .stores({})
      .upgrade(async (tx) => {
        await tx
          .table('recurring')
          .toCollection()
          .modify((r: RecurringRule) => {
            if (r.stopFrom === undefined) r.stopFrom = null;
          });
      });

    // Versión 8 (0.14): los fijos confirmados en un mes posterior al suyo guardan el día en que
    // se confirmaron (`confirmedLate`, opcional). Los datos existentes no cambian.
    this.version(8).stores({});

    // Versión 9 (0.15): sin meta anual por defecto. La de 6000 € que ponía la app pasa a 0 (sin
    // meta); cualquier otra cantidad se conserva.
    this.version(9)
      .stores({})
      .upgrade(async (tx) => {
        const row = await tx.table('settings').get('profile');
        if (row?.value && row.value.annualSavingsGoal === OLD_DEFAULT_ANNUAL_GOAL) await tx.table('settings').put({ ...row, value: { ...row.value, annualSavingsGoal: 0 } });
      });
  }
}

let current: AppDB | null = null;

/** Base de datos de la app (una sola instancia). */
export function db(): AppDB {
  if (!current) current = new AppDB();
  return current;
}

/** Solo para tests: usa otra base de datos. */
export function useDatabaseForTests(instance: AppDB): void {
  current = instance;
}

/**
 * «Borrar todo» (0.14): elimina la base de datos entera (movimientos, fijos, objetivos,
 * perfil, ajustes, avisos internos e instantáneas para deshacer). No se puede deshacer.
 * Después la app debe recargarse: al abrirla de nuevo se crea vacía, como recién instalada.
 */
export async function wipeDatabase(): Promise<void> {
  const d = db();
  const name = d.name;
  d.close();
  current = null;
  await Dexie.delete(name);
}
