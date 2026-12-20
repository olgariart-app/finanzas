// Preparación al abrir la app: primera vez (datos de ejemplo) e instantánea diaria. Los fijos ya
// no se apuntan solos: quedan pendientes hasta confirmarlos (decisión 33).
import { DEFAULT_PROFILE } from '../core/profile';
import { sampleTransactions } from '../core/sample';
import { db } from './db';
import { getMeta, setMeta } from './meta';
import { dailySnapshot } from './snapshots';

/**
 * La primera vez carga los datos de ejemplo para que la app no esté vacía. Solo una vez:
 * si se borran, no vuelven. Nunca toca una base de datos que ya tiene movimientos.
 */
export async function initDatabase(now = new Date()): Promise<void> {
  await db().transaction('rw', db().transactions, db().settings, db().meta, async () => {
    if (await getMeta<boolean>('initialized')) return;
    if ((await db().transactions.count()) === 0) await db().transactions.bulkAdd(sampleTransactions(now));
    if (!(await db().settings.get('profile'))) await db().settings.put({ key: 'profile', value: DEFAULT_PROFILE });
    await setMeta('initialized', true);
  });
  await dailySnapshot(now);
}
