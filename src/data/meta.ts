// Datos internos del dispositivo (no van en la copia).
import { db } from './db';

export type MetaKey = 'initialized' | 'sampleDismissed' | 'lastBackupAt';

export async function getMeta<T>(key: MetaKey): Promise<T | undefined> {
  return (await db().meta.get(key))?.value as T | undefined;
}

export const setMeta = (key: MetaKey, value: unknown) => db().meta.put({ key, value });
