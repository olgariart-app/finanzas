// Fechas especiales de las decoraciones de temporada (0.16).
import { describe, expect, it } from 'vitest';
import { seasonOf, specialOf } from '../src/platform/preferences';

const d = (s: string) => new Date(`${s}T12:00:00`);

describe('decoraciones de temporada', () => {
  it('reconoce las fechas especiales', () => {
    expect(specialOf(d('2027-02-12'))).toBe('sanvalentin');
    expect(specialOf(d('2027-02-14'))).toBe('sanvalentin');
    expect(specialOf(d('2027-04-23'))).toBe('santjordi');
    expect(specialOf(d('2027-10-25'))).toBe('halloween');
    expect(specialOf(d('2027-10-31'))).toBe('halloween');
    expect(specialOf(d('2026-12-31'))).toBe('anonuevo');
    expect(specialOf(d('2027-01-01'))).toBe('anonuevo');
  });
  it('el resto de días no son especiales', () => {
    for (const s of ['2027-02-11', '2027-02-15', '2027-04-20', '2027-04-24', '2027-10-24', '2027-11-01', '2026-12-30', '2027-01-02', '2026-12-27'])
      expect(specialOf(d(s))).toBeNull();
  });
  it('cada fecha especial cae en su época', () => {
    expect(seasonOf(d('2027-02-14'))).toBe('invierno');
    expect(seasonOf(d('2027-04-23'))).toBe('primavera');
    expect(seasonOf(d('2027-10-31'))).toBe('otono');
    expect(seasonOf(d('2026-12-31'))).toBe('invierno');
  });
});
