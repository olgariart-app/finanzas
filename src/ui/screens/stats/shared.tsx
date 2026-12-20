// Bloques compartidos por las estadísticas del mes y del año.
import { BUCKETS } from '../../../core/categories';
import type { BudgetLine, PeriodSummary, SubcategoryTotal } from '../../../core/stats';
import { CATEGORY_COLOR, COLORS } from '../../../styles/palette';
import { DonutChart } from '../../charts/DonutChart';
import { BarRow, Card, Kpi } from '../../components/Display';
import { useI18n } from '../../i18n';

export function SummaryKpis({ s, incomeChange, spentChange, rateNote }: { s: PeriodSummary; incomeChange: number | null; spentChange: number | null; rateNote: string }) {
  const i18n = useI18n();
  const { t } = i18n;
  return (
    <div className="kpis">
      <Kpi label={t('kpi.income')} value={i18n.euros(s.income)} color={COLORS.sage} tag={i18n.change(incomeChange)} tagTone={incomeChange !== null && incomeChange >= 0 ? 'pos' : 'neg'} />
      <Kpi label={t('kpi.spent')} value={i18n.euros(s.spent)} color={COLORS.terracotta} tag={i18n.change(spentChange)} tagTone={spentChange !== null && spentChange > 0 ? 'neg' : 'pos'} />
      <Kpi label={t('kpi.totalSaved')} value={i18n.euros(s.saved)} color={COLORS.blue} tag={t('kpi.setAsideTag', { amount: i18n.euros(s.setAside) })} />
      <Kpi label={t('kpi.rate')} value={i18n.percent(s.savingsRate)} color={COLORS.yellow} tag={rateNote || undefined} />
    </div>
  );
}

export function BudgetCard({ title, subtitle, lines }: { title: string; subtitle: string; lines: BudgetLine[] }) {
  const i18n = useI18n();
  return (
    <Card title={title} subtitle={subtitle}>
      {lines.map((l) => (
        <BarRow
          key={l.bucketId}
          title={i18n.category(l.bucketId)}
          value={`${i18n.euros(l.spent)} / ${i18n.euros(l.target)}`}
          fill={l.usage}
          color={l.over ? COLORS.terracotta : CATEGORY_COLOR[l.bucketId]}
          badge={l.over ? <span className="tag neg">{i18n.t('budget.over')}</span> : l.reached ? <span className="tag pos">{i18n.t('budget.reached')}</span> : undefined}
        />
      ))}
    </Card>
  );
}

export function SpendingDonut({ title, s, share }: { title: string; s: PeriodSummary; share: Record<string, number> }) {
  const i18n = useI18n();
  const total = BUCKETS.reduce((a, b) => a + s.byBucket[b.id], 0);
  return (
    <Card title={title} subtitle={i18n.t('donut.sub')}>
      <div className="donut">
        <DonutChart slices={BUCKETS.map((b) => ({ label: i18n.category(b.id), value: s.byBucket[b.id], color: CATEGORY_COLOR[b.id] }))} center={i18n.eurosShort(total)} caption={i18n.t('donut.caption')} />
        <div className="donut-legend">
          {BUCKETS.map((b) => (
            <div key={b.id}>
              <i className="dot" style={{ background: CATEGORY_COLOR[b.id] }} />
              <span>{i18n.category(b.id)}</span>
              <b className="num">{i18n.percent((share[b.id] ?? 0) / 100)}</b>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

export function TopSubcategories({ title, subtitle, items }: { title: string; subtitle?: string; items: SubcategoryTotal[] }) {
  const i18n = useI18n();
  const max = items[0]?.amount ?? 1;
  return (
    <Card title={title} subtitle={subtitle}>
      {items.length ? (
        items.map((i) => <BarRow key={`${i.categoryId}${i.subcategory}`} title={i18n.sub(i.subcategory)} value={i18n.euros(i.amount)} fill={i.amount / max} color={CATEGORY_COLOR[i.categoryId]} />)
      ) : (
        <p className="empty">{i18n.t('top.empty')}</p>
      )}
    </Card>
  );
}
