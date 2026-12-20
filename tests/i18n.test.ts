// Idiomas: textos completos y coherentes, y ningún texto escrito a mano en la interfaz.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { detectLanguage, translate, TRANSLATIONS } from '../src/i18n';
import { DEFAULT_SUBCATEGORIES, SAMPLE_DESCRIPTIONS } from '../src/i18n/es';
import { BUCKETS, INCOME_CATEGORY } from '../src/core/categories';
import { sampleTransactions } from '../src/core/sample';

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const tags = (s: string) => [...s.matchAll(/<(\/?)(b|em)>/g)].map((m) => m[0]);

describe('diccionarios', () => {
  const es = TRANSLATIONS.es.messages;
  for (const lang of ['ca', 'en'] as const) {
    it(`${lang}: mismas claves, sin textos vacíos, mismos huecos y énfasis que el español`, () => {
      const d = TRANSLATIONS[lang].messages;
      expect(Object.keys(d).sort()).toEqual(Object.keys(es).sort());
      for (const k of Object.keys(es) as (keyof typeof es)[]) {
        expect(d[k].trim(), `${lang} ${k}`).not.toBe('');
        expect(placeholders(d[k]), `${lang} ${k}`).toEqual(placeholders(es[k]));
        expect(tags(d[k]), `${lang} ${k}`).toEqual(tags(es[k]));
        if (k.startsWith('months.')) expect(d[k].split(',')).toHaveLength(12);
        if (k.startsWith('weekdays.')) expect(d[k].split(',')).toHaveLength(7);
      }
    });
  }
  it('todas las subcategorías de serie y descripciones de ejemplo tienen traducción', () => {
    // Todas las que se ofrecen tienen traducción; la lista puede tener además antiguas
    // (como «Freelance») para seguir traduciendo movimientos ya guardados.
    const all = [...BUCKETS.flatMap((b) => b.subcategories), ...INCOME_CATEGORY.subcategories];
    for (const s of all) expect(DEFAULT_SUBCATEGORIES as readonly string[]).toContain(s);
    const used = new Set(sampleTransactions(new Date(2026, 11, 31)).map((t) => t.description));
    for (const d of used) expect(SAMPLE_DESCRIPTIONS as readonly string[]).toContain(d);
  });
  it('sustituye valores', () => {
    expect(translate('ca', 'home.helloName', { name: 'Olga' })).toBe('Hola, Olga');
    expect(translate('en', 'cal.count.other', { n: 3 })).toBe('3 entries');
  });
  it('idioma inicial según el dispositivo', () => {
    expect(detectLanguage(['ca-ES', 'es'])).toBe('ca');
    expect(detectLanguage(['en-US'])).toBe('en');
    expect(detectLanguage(['fr-FR'])).toBe('es');
  });
});

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.tsx') ? [p] : [];
  });
}

describe('interfaz sin textos fijos', () => {
  it('los componentes no escriben texto a mano (todo pasa por el diccionario)', () => {
    const offenders: string[] = [];
    for (const f of files('src/ui')) {
      const src = readFileSync(f, 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
      for (const m of src.matchAll(/>\s*([^<>{}\n]*[A-Za-zÀ-ÿ]{2,}[^<>{}\n]*?)\s*</g)) {
        const text = m[1].trim();
        if (/[=?();&|]| as /.test(text)) continue; // código TypeScript (comparaciones, genéricos), no texto
        offenders.push(`${f}: «${text}»`);
      }
      for (const m of src.matchAll(/\b(aria-label|placeholder|title|alt|label)="([^"]*[A-Za-zÀ-ÿ]{2,}[^"]*)"/g)) offenders.push(`${f}: ${m[1]}="${m[2]}"`);
    }
    expect(offenders).toEqual([]);
  });
});
