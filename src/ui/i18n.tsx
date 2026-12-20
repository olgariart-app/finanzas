// Idioma y apariencia de la interfaz: un único proveedor guarda ambas preferencias (por
// separado) y da a los componentes los textos traducidos y los formatos del idioma.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { CategoryId, Cents, ISODate, Transaction } from '../core/types';
import { parseISODate } from '../core/dates';
import { detectLanguage, isLanguage, LANGUAGES, translate, TRANSLATIONS, type Language, type MessageKey, type Params } from '../i18n';
import { deviceLanguages, readAmbient, readLanguage, readTheme, saveAmbient, saveLanguage, saveTheme, type AmbientPreset, type Theme } from '../platform/preferences';

function makeI18n(lang: Language) {
  const locale = LANGUAGES.find((l) => l.code === lang)!.locale;
  const tr = TRANSLATIONS[lang];
  const t = (key: MessageKey, params?: Params) => translate(lang, key, params);
  const list = (key: MessageKey) => t(key).split(',');
  const nf0 = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const nf2 = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pf = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  const dateOf = (iso: ISODate) => {
    const { year, month, day } = parseISODate(iso);
    return new Date(year, month, day);
  };
  const capitalize = (s: string) => s.charAt(0).toLocaleUpperCase(locale) + s.slice(1);
  const euros = (cents: Cents, decimals = false) => (decimals ? nf2 : nf0).format(cents / 100);
  const percent = (ratio: number) => pf.format(ratio);

  return {
    lang,
    locale,
    t,
    /** Texto con énfasis: <b>…</b> y <em>…</em> del diccionario se convierten en elementos. */
    rich: (key: MessageKey, params?: Params): ReactNode => {
      const parts = t(key, params).split(/(<b>.*?<\/b>|<em>.*?<\/em>)/g).filter(Boolean);
      return parts.map((p, i) => {
        const m = /^<(b|em)>(.*)<\/\1>$/.exec(p);
        if (!m) return p;
        return m[1] === 'b' ? <b key={i}>{m[2]}</b> : <em key={i}>{m[2]}</em>;
      });
    },
    /** Singular o plural: usa key.one / key.other. */
    count: (base: CountBase, n: number) => t(n === 1 ? `${base}.one` : `${base}.other`, { n }),
    capitalize,
    euros,
    /** Versión corta para espacios pequeños a partir de 10.000 €. */
    eurosShort: (cents: Cents) =>
      Math.abs(cents) >= 1_000_000 ? new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', notation: 'compact', maximumFractionDigits: 1 }).format(cents / 100) : euros(cents),
    signedEuros: (cents: Cents, type: Transaction['type']) => `${type === 'ingreso' ? '+' : '−'}${euros(cents, true)}`,
    percent,
    change: (c: number | null) => (c === null ? '' : t(c >= 0 ? 'change.up' : 'change.down', { pct: percent(Math.abs(c)) })),
    monthName: (m: number) => new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date(2026, m, 1)),
    monthYear: (year: number, m: number) => capitalize(new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(year, m, 1))),
    monthShort: (m: number) => list('months.short')[m],
    monthInitials: () => list('months.initials'),
    weekdayName: (i: number) => list('weekdays.long')[i],
    weekdayInitials: () => list('weekdays.initials'),
    shortDate: (iso: ISODate) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(dateOf(iso)),
    longDate: (iso: ISODate) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(dateOf(iso)),
    fullDate: (iso: ISODate) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(dateOf(iso)),
    category: (id: CategoryId) => t(`category.${id}`),
    /** Subcategoría: las de serie se traducen; las propias se muestran tal cual. */
    sub: (name: string) => (tr.subcategories as Record<string, string>)[name] ?? name,
    /** Descripción a mostrar: la de los datos de ejemplo se traduce; si no hay, la subcategoría. */
    description: (tx: Pick<Transaction, 'description' | 'subcategory' | 'isSample'>) =>
      tx.description ? (tx.isSample ? ((tr.samples as Record<string, string>)[tx.description] ?? tx.description) : tx.description) : ((tr.subcategories as Record<string, string>)[tx.subcategory] ?? tx.subcategory),
    /** Separador decimal del idioma (para el CSV). */
    decimalSeparator: (new Intl.NumberFormat(locale).format(1.5).includes(',') ? ',' : '.') as ',' | '.',
  };
}

export type I18n = ReturnType<typeof makeI18n>;

type Preferences = { theme: Theme; setTheme: (t: Theme) => void; language: Language; setLanguage: (l: Language) => void; ambient: AmbientPreset; setAmbient: (a: AmbientPreset) => void };

const I18nContext = createContext<I18n>(makeI18n('es'));
const PreferencesContext = createContext<Preferences>({ theme: 'light', setTheme: () => {}, language: 'es', setLanguage: () => {}, ambient: 'turquesa', setAmbient: () => {} });

export const useI18n = () => useContext(I18nContext);
export const usePreferences = () => useContext(PreferencesContext);

const THEME_COLOR: Record<Theme, string> = { light: '#FAFAF8', dark: '#0F1416' };

/** Aplica el tema y el idioma al documento (colores, fechas nativas, guiones al cortar palabras). */
function applyToDocument(theme: Theme, lang: Language, ambient: AmbientPreset) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.ambient = ambient;
  root.lang = lang;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
}

/** Claves con singular y plural (key.one / key.other). */
type CountBase = MessageKey extends infer K ? (K extends `${infer B}.one` ? B : never) : never;

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(readTheme);
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = readLanguage();
    return isLanguage(saved) ? saved : detectLanguage(deviceLanguages());
  });
  const [ambient, setAmbientState] = useState<AmbientPreset>(readAmbient);
  useEffect(() => applyToDocument(theme, language, ambient), [theme, language, ambient]);
  const prefs = useMemo<Preferences>(
    () => ({
      theme,
      language,
      setTheme: (t) => {
        saveTheme(t);
        setThemeState(t);
      },
      setLanguage: (l) => {
        saveLanguage(l);
        setLanguageState(l);
      },
      ambient,
      setAmbient: (a) => {
        saveAmbient(a);
        setAmbientState(a);
      },
    }),
    [theme, language, ambient],
  );
  const i18n = useMemo(() => makeI18n(language), [language]);
  return (
    <PreferencesContext.Provider value={prefs}>
      <I18nContext.Provider value={i18n}>{children}</I18nContext.Provider>
    </PreferencesContext.Provider>
  );
}
