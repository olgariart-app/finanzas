// Gráfico de líneas: serie principal con área suave y referencia discontinua.
import { COLORS } from '../../styles/palette';

export type Series = { values: (number | null)[]; color: string; dashed?: boolean; area?: boolean; marker?: boolean };

const W = 340, H = 170, PT = 12, PB = 22;

export function LineChart({ series, labels, label }: { series: Series[]; labels: string[]; label: string }) {
  const all = series.flatMap((s) => s.values).filter((v): v is number => v !== null);
  const max = Math.max(1, ...all) * 1.08;
  const min = Math.min(0, ...all);
  const n = labels.length;
  const X = (i: number) => (n <= 1 ? 0 : (W * i) / (n - 1));
  const Y = (v: number) => PT + (H - PT - PB) * (1 - (v - min) / (max - min));
  const step = Math.ceil(n / 6);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={label}>
      {[0, 0.5, 1].map((f) => (
        <line key={f} x1="0" x2={W} y1={Y(min + (max - min) * f)} y2={Y(min + (max - min) * f)} style={{ stroke: COLORS.divider }} strokeDasharray="2 4" />
      ))}
      {series.map((s, k) => {
        const pts = s.values.map((v, i) => (v === null ? null : ([X(i), Y(v)] as const))).filter((p): p is readonly [number, number] => p !== null);
        if (!pts.length) return null;
        const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
        const base = Y(Math.max(min, 0));
        const last = pts[pts.length - 1];
        return (
          <g key={k}>
            {s.area && <path d={`${d}L${last[0]} ${base}L${pts[0][0]} ${base}Z`} style={{ fill: s.color }} opacity="0.16" />}
            <path d={d} fill="none" style={{ stroke: s.color }} strokeWidth={s.dashed ? 1.5 : 2.5} strokeDasharray={s.dashed ? '4 5' : undefined} strokeLinecap="round" strokeLinejoin="round" />
            {s.marker && <circle cx={last[0]} cy={last[1]} r="4.5" style={{ fill: s.color, stroke: COLORS.surface }} strokeWidth="2" />}
          </g>
        );
      })}
      {labels.map((l, i) =>
        i % step === 0 || i === n - 1 ? (
          <text key={i} x={X(i)} y={H - 4} fontSize="10" style={{ fill: COLORS.gray400 }} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}>
            {l}
          </text>
        ) : null,
      )}
    </svg>
  );
}
