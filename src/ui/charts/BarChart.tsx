// Barras verticales redondeadas, una o varias por grupo.
import { COLORS } from '../../styles/palette';

const W = 340, H = 170, PT = 10, PB = 22;

export function BarChart({ groups, labels, colors, highlight, label }: { groups: number[][]; labels: string[]; colors: string[]; highlight?: number | null; label: string }) {
  const max = Math.max(1, ...groups.flat()) * 1.08;
  const n = labels.length;
  const gw = W / n;
  const k = groups[0]?.length ?? 1;
  const bw = Math.min(14, (gw - 8) / k);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={label}>
      <line x1="0" x2={W} y1={H - PB} y2={H - PB} style={{ stroke: COLORS.divider }} />
      {groups.map((g, i) => {
        const x0 = i * gw + (gw - k * bw - (k - 1) * 3) / 2;
        const dim = highlight !== undefined && highlight !== null && highlight !== i;
        return (
          <g key={i}>
            {g.map((v, j) => {
              const h = Math.max(v > 0 ? bw : 0, ((H - PT - PB) * v) / max);
              return <rect key={j} x={x0 + j * (bw + 3)} y={H - PB - h} width={bw} height={h} rx={bw / 2} style={{ fill: colors[j] }} opacity={dim ? 0.4 : 1} />;
            })}
            <text x={i * gw + gw / 2} y={H - 5} fontSize="10" textAnchor="middle" style={{ fill: COLORS.gray400 }}>
              {labels[i]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
