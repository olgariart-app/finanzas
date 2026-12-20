// Datos que se actualizan solos: la interfaz se suscribe y recibe los cambios.
import { liveQuery } from 'dexie';
import type { AppData } from '../core/types';
import { getMeta } from './meta';
import { readAppData } from './snapshots';

export type LiveState = AppData & { sampleDismissed: boolean; lastBackupAt: string | null };

/** Se suscribe a todos los datos de la app. Devuelve la función para cancelar. */
export function watchAppData(onChange: (s: LiveState) => void, onError?: (e: unknown) => void): () => void {
  const sub = liveQuery(async () => ({
    ...(await readAppData()),
    sampleDismissed: (await getMeta<boolean>('sampleDismissed')) ?? false,
    lastBackupAt: (await getMeta<string>('lastBackupAt')) ?? null,
  })).subscribe({ next: onChange, error: onError });
  return () => sub.unsubscribe();
}
