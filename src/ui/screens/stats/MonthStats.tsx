import { previousMonth } from '../../../core/dates';
import { budgetLines, change, realAllocation, summarize, topSubcategories, transactionsInPeriod, weekdaySpending } from '../../../core/stats';
import type { LiveState } from '../../../data';
import { COLORS } from '../../../styles/palette';
import { BarChart } from '../../charts/BarChart';
import { Card } from '../../components/Display';
import { useI18n } from '../../i18n';
import { BudgetCard, SpendingDonut, SummaryKpis, TopSubcategories } from './shared';

export function MonthStats({ data, year, month, now }: { data: LiveState; year: number; month: number; now: Date }) {
  const i18n = useI18n();
  const { t } = i18n;
  const { transactions: txs, profile } = data;
  const s = summarize(txs, profile, { year, month }, now);
  const ps = summarize(txs, profile, previousMonth(year, month), now);
  const lines = budgetLines(s, profile.allocation);
  const list = transactionsInPeriod(txs, { year, month });
  const week = weekdaySpending(list);

  const finding = !s.income
    ? t('finding.noIncome', { month: i18n.monthName(month) })
    : s.saved >= 0
      ? i18n.rich('finding.saved', { pct: i18n.percent(s.savingsRate) })
      : i18n.rich('finding.overspent', { amount: i18n.euros(-s.saved) });

  return (
    <div className="stack">
      <p className="finding">{finding}</p>
      <SummaryKpis s={s} incomeChange={change(s.income, ps.income)} spentChange={change(s.spent, ps.spent)} rateNote={ps.income ? t('kpi.prevMonth', { pct: i18n.percent(ps.savingsRate) }) : ''} />
      <BudgetCard title={t('budget.title')} subtitle={t('budget.sub', { amount: i18n.euros(s.budgetBase) })} lines={lines} />
      <SpendingDonut title={t('donut.monthTitle')} s={s} share={realAllocation(s)} />
      <TopSubcategories title={t('top.monthTitle')} subtitle={t('top.monthSub')} items={topSubcategories(list)} />
      <Card title={t('week.title')} subtitle={week.maxIndex === null ? t('week.none') : t('week.max', { day: i18n.weekdayName(week.maxIndex) })}>
        <BarChart label={t('week.aria')} groups={week.totals.map((v) => [v])} labels={i18n.weekdayInitials()} colors={[COLORS.yellow]} highlight={week.maxIndex} />
      </Card>
    </div>
  );
}
