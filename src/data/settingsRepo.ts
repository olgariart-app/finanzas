// Perfil y ajustes del presupuesto.
import { DEFAULT_PROFILE, normalizeProfile } from '../core/profile';
import type { Profile } from '../core/types';
import { db } from './db';

export async function getProfile(): Promise<Profile> {
  const row = await db().settings.get('profile');
  return normalizeProfile(row?.value ?? DEFAULT_PROFILE);
}

export async function updateProfile(patch: Partial<Profile>): Promise<Profile> {
  return db().transaction('rw', db().settings, async () => {
    const next = normalizeProfile({ ...(await getProfile()), ...patch });
    await db().settings.put({ key: 'profile', value: next });
    return next;
  });
}
