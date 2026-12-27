// Idioma y apariencia de la interfaz: un único proveedor guarda ambas preferencias (por
// separado) y da a los componentes los textos traducidos y los formatos del idioma.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { CategoryDef, CategoryId, Cents, Currency, DateFormat, ISODate, Transaction } from '../core/types';
import { parseISODate } from '../core/dates';
import { DEFAULT_PROFILE } from '../core/profile';
import { CATEGORY_COLOR, COLORS } from '../styles/palette';
import { DEFAULT_CATEGORY_ICON } from './components/categoryIcons';
import { detectLanguage, isLanguage, LANGUAGES, translate, TRANSLATIONS, type Language, type MessageKey, type Params } from '../i18n';
import { deviceLanguages, onSystemThemeChange, ACCENT_FOR_AMBIENT, readAmbient, readDecorations, readLanguage, readSeasonal, readTheme, saveAmbient, saveDecorations, saveLanguage, saveSeasonal, saveTheme, systemPrefersDark, type Accent, type AmbientPreset, type SeasonalSetting, type Theme } from '../platform/preferences';

/**
 * Lo que la persona ha configurado y afecta a cómo se ve todo: sus categorías (nombres, iconos,
 * colores, subcategorías renombradas), la moneda, el formato de fecha y el primer día de la semana.
 */
export type Catalog = { categories: readonly CategoryDef[]; currency: Currency; dateFormat: DateFormat; weekStartsOn: 0 | 1 };
const DEFAULT_CATALOG: Catalog = { categories: DEFAULT_PROFILE.categories, currency: 'EUR', dateFormat: 'auto', weekStartsOn: 1 };

const pad2 = (n: number) => String(n).padStart(2, '0');

function makeI18n(lang: Language, catalog: Catalog = DEFAULT_CATALOG) {
  const locale = LANGUAGES.find((l) => l.code === lang)!.locale;
  const tr = TRANSLATIONS[lang];
  const cur = catalog.currency;
  const symbol = new Intl.NumberFormat(locale, { style: 'currency', currency: cur }).formatToParts(0).find((p) => p.type === 'currency')?.value ?? cur;
  // {cur} en cualquier texto es el símbolo de la moneda elegida.
  const t = (key: MessageKey, params?: Params) => translate(lang, key, { cur: symbol, ...params });
  const list = (key: MessageKey) => t(key).split(',');
  const nf0 = new Intl.NumberFormat(locale, { style: 'currency', currency: cur, maximumFractionDigits: 0 });
  const nf2 = new Intl.NumberFormat(locale, { style: 'currency', currency: cur, minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const catOf = (id: CategoryId) => catalog.categories.find((c) => c.id === id);
  const subNames = new Map<string, string>();
  for (const c of catalog.categories) for (const s of c.subcategories) if (s.name && !subNames.has(s.key)) subNames.set(s.key, s.name);
  const numeric = (iso: ISODate, withYear: boolean) => {
    const { year, month, day } = parseISODate(iso);
    const d = pad2(day);
    const m = pad2(month + 1);
    if (catalog.dateFormat === 'ymd') return withYear ? `${year}-${m}-${d}` : `${m}-${d}`;
    if (catalog.dateFormat === 'mdy') return withYear ? `${m}/${d}/${year}` : `${m}/${d}`;
    return withYear ? `${d}/${m}/${year}` : `${d}/${m}`;
  };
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
      Math.abs(cents) >= 1_000_000 ? new Intl.NumberFormat(locale, { style: 'currency', currency: cur, notation: 'compact', maximumFractionDigits: 1 }).format(cents / 100) : euros(cents),
    /** Símbolo de la moneda elegida. */
    currencySymbol: symbol,
    signedEuros: (cents: Cents, type: Transaction['type']) => `${type === 'ingreso' ? '+' : '−'}${euros(cents, true)}`,
    percent,
    change: (c: number | null) => (c === null ? '' : t(c >= 0 ? 'change.up' : 'change.down', { pct: percent(Math.abs(c)) })),
    monthName: (m: number) => new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date(2026, m, 1)),
    monthYear: (year: number, m: number) => capitalize(new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(year, m, 1))),
    monthShort: (m: number) => list('months.short')[m],
    monthInitials: () => list('months.initials'),
    weekdayName: (i: number) => list('weekdays.long')[i],
    /** Iniciales de los días empezando por el primer día de la semana elegido. */
    weekdayInitials: () => {
      const l = list('weekdays.initials'); // lunes primero
      return catalog.weekStartsOn === 0 ? [l[6], ...l.slice(0, 6)] : l;
    },
    weekStartsOn: catalog.weekStartsOn,
    shortDate: (iso: ISODate) => (catalog.dateFormat === 'auto' ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(dateOf(iso)) : numeric(iso, false)),
    longDate: (iso: ISODate) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(dateOf(iso)),
    fullDate: (iso: ISODate) => (catalog.dateFormat === 'auto' ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(dateOf(iso)) : numeric(iso, true)),
    /** Categorías de la persona, en su orden. */
    categories: catalog.categories,
    expenseCategories: catalog.categories.filter((c) => c.kind === 'gasto'),
    incomeCategories: catalog.categories.filter((c) => c.kind === 'ingreso'),
    /** Nombre de una categoría: el puesto por la persona o el de serie traducido. */
    category: (id: CategoryId) => catOf(id)?.name ?? ((tr.messages as Record<string, string>)[`category.${id}`] !== undefined ? t(`category.${id}` as MessageKey) : id),
    categoryColor: (id: CategoryId) => catOf(id)?.color ?? CATEGORY_COLOR[id] ?? COLORS.gray400,
    categoryIcon: (id: CategoryId) => catOf(id)?.icon ?? DEFAULT_CATEGORY_ICON[id] ?? 'tag',
    /** Subcategoría: nombre puesto por la persona, la de serie traducida o la propia clave. */
    sub: (key: string) => subNames.get(key) ?? (tr.subcategories as Record<string, string>)[key] ?? key,
    /** Descripción a mostrar: la de los datos de ejemplo se traduce; si no hay, la subcategoría. */
    description: (tx: Pick<Transaction, 'description' | 'subcategory' | 'isSample'>) =>
      tx.description ? (tx.isSample ? ((tr.samples as Record<string, string>)[tx.description] ?? tx.description) : tx.description) : (subNames.get(tx.subcategory) ?? (tr.subcategories as Record<string, string>)[tx.subcategory] ?? tx.subcategory),
    /** Separador decimal del idioma (para el CSV). */
    decimalSeparator: (new Intl.NumberFormat(locale).format(1.5).includes(',') ? ',' : '.') as ',' | '.',
  };
}

export type I18n = ReturnType<typeof makeI18n>;

type Preferences = {
  theme: Theme;
  /** Tema que se ve ahora (el automático, resuelto según el sistema). */
  resolvedTheme: 'light' | 'dark';
  setTheme: (t: Theme) => void;
  language: Language;
  setLanguage: (l: Language) => void;
  ambient: AmbientPreset;
  setAmbient: (a: AmbientPreset) => void;
  /** Acento: va con el fondo elegido (no se personaliza). */
  accent: Accent;
  seasonal: SeasonalSetting;
  setSeasonal: (s: SeasonalSetting) => void;
  decorations: boolean;
  setDecorations: (on: boolean) => void;
};

const I18nContext = createContext<I18n>(makeI18n('es'));
const CatalogContext = createContext<{ catalog: Catalog; setCatalog: (c: Catalog) => void }>({ catalog: DEFAULT_CATALOG, setCatalog: () => {} });

/** La app pasa aquí lo configurado en el perfil (categorías, moneda, formatos) cuando cambia. */
export function useSyncCatalog(c: Catalog) {
  const { setCatalog } = useContext(CatalogContext);
  useEffect(() => setCatalog(c), [c, setCatalog]);
}
const PreferencesContext = createContext<Preferences>({ theme: 'light', resolvedTheme: 'light', setTheme: () => {}, language: 'es', setLanguage: () => {}, ambient: 'turquesa', setAmbient: () => {}, accent: 'turquesa', seasonal: 'auto', setSeasonal: () => {}, decorations: true, setDecorations: () => {} });

export const useI18n = () => useContext(I18nContext);
export const usePreferences = () => useContext(PreferencesContext);

const THEME_COLOR: Record<'light' | 'dark', string> = { light: '#FAFAF8', dark: '#0F1416' };

/** Aplica el tema y el idioma al documento (colores, fechas nativas, guiones al cortar palabras). */
function applyToDocument(theme: 'light' | 'dark', lang: Language, ambient: AmbientPreset, accent: Accent) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.ambient = ambient;
  root.dataset.accent = accent;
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
  const [seasonal, setSeasonalState] = useState<SeasonalSetting>(readSeasonal);
  const [decorations, setDecorationsState] = useState<boolean>(readDecorations);
  const [systemDark, setSystemDark] = useState(systemPrefersDark);
  useEffect(() => onSystemThemeChange(() => setSystemDark(systemPrefersDark())), []);
  const resolvedTheme = theme === 'auto' ? (systemDark ? 'dark' : 'light') : theme;
  const accent = ACCENT_FOR_AMBIENT[ambient];
  useEffect(() => applyToDocument(resolvedTheme, language, ambient, accent), [resolvedTheme, language, ambient, accent]);
  const prefs = useMemo<Preferences>(
    () => ({
      theme,
      resolvedTheme,
      accent,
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
      seasonal,
      setSeasonal: (s) => {
        saveSeasonal(s);
        setSeasonalState(s);
      },
      decorations,
      setDecorations: (on) => {
        saveDecorations(on);
        setDecorationsState(on);
      },
    }),
    [theme, resolvedTheme, accent, language, ambient, seasonal, decorations],
  );
  const [catalog, setCatalog] = useState<Catalog>(DEFAULT_CATALOG);
  const catalogCtx = useMemo(() => ({ catalog, setCatalog }), [catalog]);
  const i18n = useMemo(() => makeI18n(language, catalog), [language, catalog]);
  return (
    <PreferencesContext.Provider value={prefs}>
      <CatalogContext.Provider value={catalogCtx}>
        <I18nContext.Provider value={i18n}>{children}</I18nContext.Provider>
      </CatalogContext.Provider>
    </PreferencesContext.Provider>
  );
}
