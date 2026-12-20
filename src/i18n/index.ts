// Idiomas de la app. Para añadir uno: crea su archivo con el tipo Translations (TypeScript
// avisa de cada clave que falte) y regístralo aquí.
import type { MessageKey, Translations } from './es';
import { spanish } from './es';
import { catalan } from './ca';
import { english } from './en';

export type { MessageKey } from './es';
export type Language = 'es' | 'ca' | 'en';

export const LANGUAGES: { code: Language; name: string; locale: string }[] = [
  { code: 'es', name: 'Español', locale: 'es-ES' },
  { code: 'ca', name: 'Català', locale: 'ca-ES' },
  { code: 'en', name: 'English', locale: 'en-GB' },
];

export const TRANSLATIONS: Record<Language, Translations> = { es: spanish, ca: catalan, en: english };

export const isLanguage = (v: unknown): v is Language => v === 'es' || v === 'ca' || v === 'en';

/** Idioma inicial según el dispositivo (catalán o inglés si es el del sistema; si no, español). */
export function detectLanguage(preferred: readonly string[]): Language {
  for (const l of preferred) {
    const code = l.slice(0, 2).toLowerCase();
    if (isLanguage(code)) return code;
  }
  return 'es';
}

export type Params = Record<string, string | number>;

/** Texto de una clave con sus valores {nombre} sustituidos. */
export function translate(lang: Language, key: MessageKey, params?: Params): string {
  const text = TRANSLATIONS[lang].messages[key];
  return params ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : text;
}
