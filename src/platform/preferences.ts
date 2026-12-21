// Preferencias del dispositivo (tema e idioma). Se guardan aparte de los datos financieros:
// no van en la base de datos ni en las copias, y cada una por separado.
export type Theme = 'light' | 'dark' | 'auto';
/** Color de acento (la marca). Turquesa es el de siempre. */
export type Accent = 'turquesa' | 'verde' | 'azul' | 'coral';
export const ACCENTS: readonly Accent[] = ['turquesa', 'verde', 'azul', 'coral'];
/** Combinación de colores del fondo ambiental. */
export type AmbientPreset = 'turquesa' | 'salvia' | 'coral';
export const AMBIENT_PRESETS: readonly AmbientPreset[] = ['turquesa', 'salvia', 'coral']; // «lavanda» (0.7) ya no existe: se vuelve a turquesa

const KEYS = { theme: 'finanzas.tema', language: 'finanzas.idioma', ambient: 'finanzas.fondo', accent: 'finanzas.acento' } as const;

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

export const readTheme = (): Theme => {
  const v = read(KEYS.theme);
  return v === 'dark' || v === 'auto' ? v : 'light';
};
export const saveTheme = (t: Theme) => write(KEYS.theme, t);
export const readLanguage = (): string | null => read(KEYS.language);
export const saveLanguage = (l: string) => write(KEYS.language, l);
export const readAmbient = (): AmbientPreset => {
  const v = read(KEYS.ambient);
  return (AMBIENT_PRESETS as readonly string[]).includes(v ?? '') ? (v as AmbientPreset) : 'turquesa';
};
export const saveAmbient = (a: AmbientPreset) => write(KEYS.ambient, a);
export const deviceLanguages = (): readonly string[] => (typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : []);
export const readAccent = (): Accent => {
  const v = read(KEYS.accent);
  return (ACCENTS as readonly string[]).includes(v ?? '') ? (v as Accent) : 'turquesa';
};
export const saveAccent = (a: Accent) => write(KEYS.accent, a);
/** El sistema está en modo oscuro (para el tema automático). */
export const systemPrefersDark = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
/** Avisa cuando el sistema cambia entre claro y oscuro. Devuelve cómo dejar de escuchar. */
export function onSystemThemeChange(cb: () => void): () => void {
  if (typeof matchMedia !== 'function') return () => {};
  const m = matchMedia('(prefers-color-scheme: dark)');
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
}
