// Separación de capas: la lógica financiera (src/core) no depende de la base de datos, de la
// interfaz ni del navegador, y solo src/data usa la base de datos.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function files(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}
const importsOf = (f: string) => [...readFileSync(f, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);

describe('arquitectura', () => {
  it('src/core no importa de data, ui, platform, styles, i18n, react ni dexie', () => {
    const offenders = files('src/core').flatMap((f) => {
      const bad = importsOf(f)
        .filter((s) => /(^|\/)(data|ui|platform|styles|i18n)(\/|$)/.test(s) || /^(react|react-dom|dexie)/.test(s))
        .map((s) => `${f} → ${s}`);
      if (/\b(window|document|localStorage|indexedDB)\./.test(readFileSync(f, 'utf8'))) bad.push(`${f} usa APIs del navegador`);
      return bad;
    });
    expect(offenders).toEqual([]);
  });

  it('solo src/data usa la base de datos', () => {
    const offenders = files('src')
      .filter((f) => !f.startsWith(join('src', 'data')))
      .filter((f) => importsOf(f).some((s) => /^dexie/.test(s)));
    expect(offenders).toEqual([]);
  });

  it('src/data no importa de la interfaz', () => {
    const offenders = files('src/data').flatMap((f) => importsOf(f).filter((s) => /(^|\/)(ui|styles)(\/|$)|^react/.test(s)).map((s) => `${f} → ${s}`));
    expect(offenders).toEqual([]);
  });
});
