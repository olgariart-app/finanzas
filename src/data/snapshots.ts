// Instantáneas internas para deshacer: antes de importar, antes de borrar y una al día.
import { buildBackup } from '../core/backup/format';
import { normalizeProfile } from '../core/profile';
import type { AppData } from '../core/types';
import { db, type Snapshot } from './db';

declare const __APP_VERSION__: string;
const appVersion = () => (typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev');

/** Cuántas instantáneas se guardan como máximo (las más antiguas se borran). */
export const MAX_SNAPSHOTS = 15;

export async function readAppData(): Promise<AppData> {
  const [transactions, recurring, goals, profileRow] = await Promise.all([db().transactions.toArray(), db().recurring.toArray(), db().goals.toArray(), db().settings.get('profile')]);
  return { transactions, recurring, goals, profile: normalizeProfile(profileRow?.value) };
}

export async function takeSnapshot(reason: Snapshot['reason'], now = new Date()): Promise<number> {
  const backup = await buildBackup(await readAppData(), appVersion(), now.toISOString());
  const id = await db().snapshots.add({ createdAt: now.toISOString(), reason, backup });
  const ids = await db().snapshots.orderBy('id').primaryKeys();
  if (ids.length > MAX_SNAPSHOTS) await db().snapshots.bulkDelete(ids.slice(0, ids.length - MAX_SNAPSHOTS));
  return id;
}

/** Una instantánea al día como mucho (se llama al abrir la app). */
export async function dailySnapshot(now = new Date()): Promise<boolean> {
  const day = now.toISOString().slice(0, 10);
  const last = await db().snapshots.where('reason').equals('diaria').last();
  if (last?.createdAt.slice(0, 10) === day) return false;
  if ((await db().transactions.count()) === 0) return false;
  await takeSnapshot('diaria', now);
  return true;
}

export const latestSnapshot = (reason?: Snapshot['reason']) =>
  reason ? db().snapshots.where('reason').equals(reason).last() : db().snapshots.orderBy('id').last();

/** Sustituye todos los datos por los de la copia (en una sola transacción: todo o nada). */
export async function replaceAppData(data: AppData): Promise<void> {
  await db().transaction('rw', [db().transactions, db().recurring, db().goals, db().settings], async () => {
    await db().transactions.clear();
    await db().transactions.bulkAdd(data.transactions);
    await db().recurring.clear();
    await db().recurring.bulkAdd(data.recurring);
    await db().goals.clear();
    await db().goals.bulkAdd(data.goals);
    await db().settings.put({ key: 'profile', value: normalizeProfile(data.profile) });
  });
}
