// Copias de seguridad: exportar, comprobar, importar y deshacer la última importación.
import { backupFileName, buildBackup, checkBackup, type BackupError, type BackupSummary } from '../core/backup/format';
import type { AppData } from '../core/types';
import { latestSnapshot, readAppData, replaceAppData, takeSnapshot } from './snapshots';
import { setMeta } from './meta';

declare const __APP_VERSION__: string;
const appVersion = () => (typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev');

export async function exportBackup(now = new Date()): Promise<{ fileName: string; text: string; transactions: number }> {
  const backup = await buildBackup(await readAppData(), appVersion(), now.toISOString());
  await setMeta('lastBackupAt', now.toISOString());
  return { fileName: backupFileName(now), text: JSON.stringify(backup, null, 1), transactions: backup.counts.transactions };
}

export type ImportPreview = { ok: true; summary: BackupSummary; data: AppData } | { ok: false; error: BackupError; detail?: string };

/** Comprueba la copia sin tocar nada. */
export const previewImport = (text: string): Promise<ImportPreview> => checkBackup(text);

/** Sustituye los datos por los de la copia ya comprobada. Antes guarda una instantánea. */
export async function applyImport(preview: Extract<ImportPreview, { ok: true }>, now = new Date()): Promise<void> {
  await takeSnapshot('antes-de-importar', now);
  await replaceAppData(preview.data);
  await setMeta('sampleDismissed', !preview.data.transactions.some((t) => t.isSample));
}

/** Vuelve a como estaba todo antes de la última importación o borrado. */
export async function undoLastChange(now = new Date()): Promise<boolean> {
  const snap = await latestSnapshot();
  if (!snap || snap.reason === 'diaria' || snap.reason === 'antes-de-deshacer') return false;
  const check = await checkBackup(JSON.stringify(snap.backup));
  if (!check.ok) return false;
  await takeSnapshot('antes-de-deshacer', now);
  await replaceAppData(check.data);
  return true;
}
