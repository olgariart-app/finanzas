// Colores del design system para los gráficos SVG y los indicadores (mismos valores que tokens.css).
import type { CategoryId } from '../core/types';
import type { SavingsLevel } from '../core/stats';

export const COLORS = {
  // Neutros: variables del tema (cambian entre claro y oscuro). En SVG se usan en style.
  ink: 'var(--text)',
  gray700: 'var(--text-secondary)',
  gray400: 'var(--text-muted)',
  gray100: 'var(--field)',
  divider: 'var(--divider)',
  surface: 'var(--surface)',
  // Acentos semánticos: los mismos en los dos temas.
  brand: '#10A5A5',
  sage: '#2FBF85',
  blue: '#4F8DFD',
  terracotta: '#FF7759',
  yellow: '#FFB238',
  lavender: '#9B7BFF',
} as const;

/** Color identificativo de cada categoría (solo en indicadores, iconos y gráficos). */
export const CATEGORY_COLOR: Record<CategoryId, string> = {
  nec: COLORS.blue,
  oci: COLORS.yellow,
  for: COLORS.lavender,
  sal: COLORS.terracotta,
  aho: COLORS.sage,
  inv: COLORS.brand,
  ing: COLORS.sage,
};

/** Color de cada nivel de la tasa de ahorro mensual. */
export const SAVINGS_LEVEL_COLOR: Record<SavingsLevel, string> = {
  'sin-datos': COLORS.gray100,
  negativo: COLORS.terracotta,
  bajo: COLORS.yellow,
  medio: '#9FE3C5',
  alto: COLORS.sage,
};

/** Tonos del calendario según la intensidad de gasto del día (0 a 3). */
export const SPEND_SCALE = ['var(--spend-0)', 'var(--spend-1)', 'var(--spend-2)', 'var(--spend-3)'] as const;
