// Colores del design system para los gráficos SVG y los indicadores (mismos valores que tokens.css).
import type { CategoryId } from '../core/types';
import type { SavingsLevel } from '../core/stats';

export const COLORS = {
  ink: '#252523',
  gray700: '#555552',
  gray400: '#A5A5A2',
  gray100: '#F0F0EE',
  divider: '#EBEAE6',
  sage: '#9EAD9A',
  blue: '#A5B5C5',
  terracotta: '#CC8B72',
  yellow: '#D8BC7B',
  lavender: '#B9AFC4',
} as const;

/** Color identificativo de cada categoría (solo en indicadores, iconos y gráficos). */
export const CATEGORY_COLOR: Record<CategoryId, string> = {
  nec: COLORS.blue,
  oci: COLORS.yellow,
  for: COLORS.lavender,
  sal: COLORS.terracotta,
  aho: COLORS.sage,
  inv: COLORS.gray700,
  ing: COLORS.sage,
};

/** Color de cada nivel de la tasa de ahorro mensual. */
export const SAVINGS_LEVEL_COLOR: Record<SavingsLevel, string> = {
  'sin-datos': COLORS.gray100,
  negativo: COLORS.terracotta,
  bajo: COLORS.yellow,
  medio: '#C9D2C6',
  alto: COLORS.sage,
};

/** Tonos del calendario según la intensidad de gasto del día (0 a 3). */
export const SPEND_SCALE = ['#F3E6E0', '#E9CDBF', '#DDAE98', COLORS.terracotta] as const;
