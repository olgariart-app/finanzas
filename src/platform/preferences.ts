// Preferencias del dispositivo (tema e idioma). Se guardan aparte de los datos financieros:
// no van en la base de datos ni en las copias, y cada una por separado.
export type Theme = 'light' | 'dark';

const KEYS = { theme: 'finanzas.tema', language: 'finanzas.idioma' } as const;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // almacenamiento no disponible (navegación privada): se usan los valores por defecto
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* sin almacenamiento: la preferencia dura hasta cerrar la app */
  }
}

export const readTheme = (): Theme => (read(KEYS.theme) === 'dark' ? 'dark' : 'light');
export const saveTheme = (t: Theme) => write(KEYS.theme, t);
export const readLanguage = (): string | null => read(KEYS.language);
export const saveLanguage = (l: string) => write(KEYS.language, l);
export const deviceLanguages = (): readonly string[] => (typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : []);
