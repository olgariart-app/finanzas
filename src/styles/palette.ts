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
  // Balances: verde (positivo) y rojo (negativo), con texto del mismo tono más oscuro.
  positive: '#22B573',
  negative: '#EB4D4B',
  // Resto de colores: pastel brillantes, iguales en los dos temas.
  brand: '#4ECDC0',
  sage: '#7DDBA9', // ingresos y ahorro
  blue: '#8DB6FF',
  terracotta: '#FF9E8C', // gasto (no es un balance negativo)
  yellow: '#FFD36E',
  lavender: '#BCA7FF',
  pink: '#FF9EC4',
  teal: '#78D6CC',
} as const;

/** Color identificativo de cada categoría (solo en indicadores, iconos y gráficos). */
export const CATEGORY_COLOR: Record<CategoryId, string> = {
  nec: COLORS.blue,
  oci: COLORS.yellow,
  for: COLORS.lavender,
  sal: COLORS.pink,
  aho: COLORS.sage,
  inv: COLORS.teal,
  ing: COLORS.sage,
};

/** Color de cada nivel de la tasa de ahorro mensual. */
export const SAVINGS_LEVEL_COLOR: Record<SavingsLevel, string> = {
  'sin-datos': COLORS.gray100,
  negativo: '#F37472',
  bajo: COLORS.yellow,
  medio: '#BDEFD5',
  alto: '#4CC98C',
};

/** Tonos del calendario según la intensidad de gasto del día (0 a 3). */
export const SPEND_SCALE = ['var(--spend-0)', 'var(--spend-1)', 'var(--spend-2)', 'var(--spend-3)'] as const;
