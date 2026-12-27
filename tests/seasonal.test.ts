// Época del año de las animaciones y adornos de temporada (hemisferio norte, por meses).
import { describe, expect, it } from 'vitest';
import { seasonOf } from '../src/platform/preferences';

const d = (s: string) => new Date(`${s}T12:00:00`);

describe('época de temporada', () => {
  it('asigna cada mes a su época', () => {
    expect(seasonOf(d('2026-12-27'))).toBe('invierno');
    expect(seasonOf(d('2027-02-14'))).toBe('invierno');
    expect(seasonOf(d('2027-03-01'))).toBe('primavera');
    expect(seasonOf(d('2027-05-31'))).toBe('primavera');
    expect(seasonOf(d('2027-06-01'))).toBe('verano');
    expect(seasonOf(d('2027-08-31'))).toBe('verano');
    expect(seasonOf(d('2027-09-01'))).toBe('otono');
    expect(seasonOf(d('2027-11-30'))).toBe('otono');
  });
});
