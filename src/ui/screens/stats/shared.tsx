// Bloques compartidos por las estadísticas del mes y del año.
import type { BudgetLine, PeriodSummary, SubcategoryTotal } from '../../../core/stats';
import { COLORS } from '../../../styles/palette';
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

/**
 * ¿En qué se va el dinero? + presupuesto por categoría, en una sola tarjeta: el anillo con el
 * reparto de las salidas y, por partida, su parte del total y el gasto frente a lo previsto.
 */
export function SpendingCard({ title, s, share, lines }: { title: string; s: PeriodSummary; share: Record<string, number>; lines: BudgetLine[] }) {
  const i18n = useI18n();
  const { t } = i18n;
  const ids = Object.keys(s.byBucket);
  const total = ids.reduce((a, id) => a + s.byBucket[id], 0);
  return (
    <Card className="card-primary" title={title} subtitle={s.income > 0 ? t('spend.sub', { amount: i18n.euros(s.budgetBase) }) : t('spend.subGeneric')}>
      <div className="spend-donut">
        <DonutChart slices={ids.map((id) => ({ label: i18n.category(id), value: s.byBucket[id], color: i18n.categoryColor(id) }))} center={i18n.eurosShort(total)} caption={t('donut.caption')} />
      </div>
      {lines.map((l) => (
        <BarRow
          key={l.bucketId}
          icon={<i className="dot" style={{ background: i18n.categoryColor(l.bucketId) }} />}
          title={<>{i18n.category(l.bucketId)} {total > 0 && <span className="share">{t('spend.share', { pct: i18n.percent((share[l.bucketId] ?? 0) / 100) })}</span>}</>}
          value={`${i18n.euros(l.spent)} / ${i18n.euros(l.target)}`}
          fill={l.usage}
          color={l.over ? COLORS.negative : i18n.categoryColor(l.bucketId)}
          badge={l.over ? <span className="tag neg">{t('budget.over')}</span> : l.reached ? <span className="tag pos">{t('budget.reached')}</span> : undefined}
        />
      ))}
    </Card>
  );
}

export function TopSubcategories({ title, subtitle, items }: { title: string; subtitle?: string; items: SubcategoryTotal[] }) {
  const i18n = useI18n();
  const max = items[0]?.amount ?? 1;
  return (
    <Card title={title} subtitle={subtitle}>
      {items.length ? (
        items.map((i) => <BarRow key={`${i.categoryId}${i.subcategory}`} title={i18n.sub(i.subcategory)} value={i18n.euros(i.amount)} fill={i.amount / max} color={i18n.categoryColor(i.categoryId)} />)
      ) : (
        <p className="empty">{i18n.t('top.empty')}</p>
      )}
    </Card>
  );
}
