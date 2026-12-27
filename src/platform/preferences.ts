// Preferencias del dispositivo (tema e idioma). Se guardan aparte de los datos financieros:
// no van en la base de datos ni en las copias, y cada una por separado.
export type Theme = 'light' | 'dark' | 'auto';
/** Color de acento (la marca). Turquesa es el de siempre. */
/**
 * Color de acento (0.15.1): ya no se elige; va con el fondo. «coral» y «azul» ya no existen.
 */
export type Accent = 'turquesa' | 'verde' | 'lavanda' | 'miel';
/** Combinación de colores del fondo ambiental. */
export type AmbientPreset = 'turquesa' | 'salvia' | 'melocoton' | 'mantequilla';
// 0.15: «melocoton» (lavanda, coral y melocotón) y «mantequilla» (mantequilla, champán y salvia).
// La antigua «lavanda» (0.7) y «coral» (quitado en la 0.15.1) ya no existen: se vuelve a turquesa.
export const AMBIENT_PRESETS: readonly AmbientPreset[] = ['turquesa', 'salvia', 'melocoton', 'mantequilla'];
/** Acento de cada fondo. */
export const ACCENT_FOR_AMBIENT: Record<AmbientPreset, Accent> = { turquesa: 'turquesa', salvia: 'verde', melocoton: 'lavanda', mantequilla: 'miel' };

/**
 * Animaciones de temporada (prueba de la 0.14): apagadas, según la fecha o una época fija para
 * probarla. Invierno: nieve que se acumula en la barra; primavera: pétalos; verano: destellos;
 * otoño: hojas.
 */
export type Season = 'invierno' | 'primavera' | 'verano' | 'otono';
export type SeasonalSetting = 'off' | 'auto' | Season;
export const SEASONS: readonly Season[] = ['invierno', 'primavera', 'verano', 'otono'];
/** Época del año en el hemisferio norte (por meses). */
export const seasonOf = (d: Date): Season => {
  const m = d.getMonth();
  return m === 11 || m <= 1 ? 'invierno' : m <= 4 ? 'primavera' : m <= 7 ? 'verano' : 'otono';
};

/** Fechas especiales con decoración propia (solo con la época automática). */
export type Special = 'sanvalentin' | 'santjordi' | 'halloween' | 'anonuevo';
export const specialOf = (d: Date): Special | null => {
  const m = d.getMonth() + 1;
  const day = d.getDate();
  if (m === 2 && day >= 12 && day <= 14) return 'sanvalentin';
  if (m === 4 && day >= 21 && day <= 23) return 'santjordi';
  if (m === 10 && day >= 25) return 'halloween';
  if ((m === 12 && day === 31) || (m === 1 && day === 1)) return 'anonuevo';
  return null;
};

const KEYS = { theme: 'finanzas.tema', language: 'finanzas.idioma', ambient: 'finanzas.fondo', seasonal: 'finanzas.temporada', decorations: 'finanzas.adornos' } as const;

/**
 * «Borrar todo»: quita todas las preferencias de la app guardadas en este dispositivo (tema,
 * idioma, fondo, acento, animaciones de temporada y cualquier otra con el prefijo «finanzas.»).
 */
export function clearAllPreferences(): void {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('finanzas.')) localStorage.removeItem(k);
    for (const k of Object.keys(sessionStorage)) if (k.startsWith('finanzas.')) sessionStorage.removeItem(k);
  } catch {
    /* sin almacenamiento: no hay nada que borrar */
  }
}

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
/** Por defecto, según la fecha (activadas mientras dura la prueba). */
export const readSeasonal = (): SeasonalSetting => {
  const v = read(KEYS.seasonal);
  return v === 'off' || v === 'auto' || (SEASONS as readonly string[]).includes(v ?? '') ? (v as SeasonalSetting) : 'auto';
};
export const saveSeasonal = (s: SeasonalSetting) => write(KEYS.seasonal, s);
/** Adornos de temporada (gorro, ramas…) en las tarjetas: se pueden quitar dejando las animaciones. */
export const readDecorations = (): boolean => read(KEYS.decorations) !== 'off';
export const saveDecorations = (on: boolean) => write(KEYS.decorations, on ? 'on' : 'off');
/** El sistema está en modo oscuro (para el tema automático). */
export const systemPrefersDark = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
/** Avisa cuando el sistema cambia entre claro y oscuro. Devuelve cómo dejar de escuchar. */
export function onSystemThemeChange(cb: () => void): () => void {
  if (typeof matchMedia !== 'function') return () => {};
  const m = matchMedia('(prefers-color-scheme: dark)');
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
}
