// Bloques compartidos por las estadísticas del mes y del año.
import { BUCKETS, bucketById } from '../../../core/categories';
import type { BudgetLine, PeriodSummary, SubcategoryTotal } from '../../../core/stats';
import { CATEGORY_COLOR, COLORS } from '../../../styles/palette';
import { DonutChart } from '../../charts/DonutChart';
import { BarRow, Card, Kpi } from '../../components/Display';
import { changeLabel, euros, eurosShort, percent } from '../../format';

export function SummaryKpis({ s, incomeChange, spentChange, rateNote }: { s: PeriodSummary; incomeChange: number | null; spentChange: number | null; rateNote: string }) {
  return (
    <div className="kpis">
      <Kpi label="Ingresos" value={euros(s.income)} color={COLORS.sage} tag={changeLabel(incomeChange)} tagTone={incomeChange !== null && incomeChange >= 0 ? 'pos' : 'neg'} />
      <Kpi label="Gastado" value={euros(s.spent)} color={COLORS.terracotta} tag={changeLabel(spentChange)} tagTone={spentChange !== null && spentChange > 0 ? 'neg' : 'pos'} />
      <Kpi label="Ahorro total" value={euros(s.saved)} color={COLORS.blue} tag={`${euros(s.setAside)} apartado`} />
      <Kpi label="Tasa de ahorro" value={percent(s.savingsRate)} color={COLORS.yellow} tag={rateNote || undefined} />
    </div>
  );
}

export function BudgetCard({ title, subtitle, lines }: { title: string; subtitle: string; lines: BudgetLine[] }) {
  return (
    <Card title={title} subtitle={subtitle}>
      {lines.map((l) => (
        <BarRow
          key={l.bucketId}
          title={bucketById(l.bucketId).name}
          value={`${euros(l.spent)} / ${euros(l.target)}`}
          fill={l.usage}
          color={l.over ? COLORS.terracotta : CATEGORY_COLOR[l.bucketId]}
          badge={l.over ? <span className="tag neg">se pasa</span> : l.reached ? <span className="tag pos">conseguido</span> : undefined}
        />
      ))}
    </Card>
  );
}

export function SpendingDonut({ title, s, share }: { title: string; s: PeriodSummary; share: Record<string, number> }) {
  const total = BUCKETS.reduce((a, b) => a + s.byBucket[b.id], 0);
  return (
    <Card title={title} subtitle="Incluye lo que apartas a ahorro e inversión.">
      <div className="donut">
        <DonutChart slices={BUCKETS.map((b) => ({ label: b.name, value: s.byBucket[b.id], color: CATEGORY_COLOR[b.id] }))} center={eurosShort(total)} caption="total salidas" />
        <div className="donut-legend">
          {BUCKETS.map((b) => (
            <div key={b.id}>
              <i className="dot" style={{ background: CATEGORY_COLOR[b.id] }} />
              {b.name}
              <b className="num">{Math.round(share[b.id] ?? 0)} %</b>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

export function TopSubcategories({ title, subtitle, items }: { title: string; subtitle?: string; items: SubcategoryTotal[] }) {
  const max = items[0]?.amount ?? 1;
  return (
    <Card title={title} subtitle={subtitle}>
      {items.length ? (
        items.map((i) => <BarRow key={`${i.categoryId}${i.subcategory}`} title={i.subcategory} value={euros(i.amount)} fill={i.amount / max} color={CATEGORY_COLOR[i.categoryId]} />)
      ) : (
        <p className="empty">Sin gastos todavía</p>
      )}
    </Card>
  );
}
