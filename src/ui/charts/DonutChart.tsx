// Anillo de reparto. Colores sólidos por segmento; textos con los colores del tema.
import { COLORS } from '../../styles/palette';

export type Slice = { label: string; value: number; color: string };

export function DonutChart({ slices, center, caption }: { slices: Slice[]; center: string; caption: string }) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  const R = 58, r = 42, C = 70;
  const P = (rad: number, a: number) => `${C + rad * Math.cos(a)} ${C + rad * Math.sin(a)}`;
  let a0 = -Math.PI / 2;
  const gap = slices.filter((s) => s.value > 0).length > 1 ? 0.025 : 0;
  return (
    <svg viewBox="0 0 140 140" className="chart" role="img" aria-label={`${caption}: ${center}`}>
      {total <= 0 ? (
        <circle cx={C} cy={C} r={(R + r) / 2} fill="none" style={{ stroke: COLORS.gray100 }} strokeWidth={R - r} />
      ) : (
        slices
          .filter((s) => s.value > 0)
          .map((s) => {
            const sweep = (s.value / total) * Math.PI * 2;
            const a1 = a0 + Math.max(0.0001, sweep - gap);
            const large = a1 - a0 > Math.PI ? 1 : 0;
            const d = `M${P(R, a0)}A${R} ${R} 0 ${large} 1 ${P(R, a1)}L${P(r, a1)}A${r} ${r} 0 ${large} 0 ${P(r, a0)}Z`;
            a0 += sweep;
            return <path key={s.label} d={d} style={{ fill: s.color }} />;
          })
      )}
      <text x={C} y={C + 2} textAnchor="middle" fontSize="16" fontWeight="600" style={{ fill: COLORS.ink }}>
        {center}
      </text>
      <text x={C} y={C + 17} textAnchor="middle" fontSize="9" style={{ fill: COLORS.gray400 }}>
        {caption}
      </text>
    </svg>
  );
}
