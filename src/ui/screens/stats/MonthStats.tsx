import { previousMonth } from '../../../core/dates';
import { budgetLines, change, realAllocation, summarize, topSubcategories, transactionsInPeriod } from '../../../core/stats';
import type { LiveState } from '../../../data';
import { useI18n } from '../../i18n';
import { SpendingCard, SummaryKpis, TopSubcategories } from './shared';

export function MonthStats({ data, year, month, now }: { data: LiveState; year: number; month: number; now: Date }) {
  const i18n = useI18n();
  const { t } = i18n;
  const { transactions: txs, profile } = data;
  const s = summarize(txs, profile, { year, month }, now);
  const ps = summarize(txs, profile, previousMonth(year, month), now);
  const lines = budgetLines(s, profile.allocation);
  const list = transactionsInPeriod(txs, { year, month });

  const finding = !s.income
    ? t('finding.noIncome', { month: i18n.monthName(month) })
    : s.saved >= 0
      ? i18n.rich('finding.saved', { pct: i18n.percent(s.savingsRate) })
      : i18n.rich('finding.overspent', { amount: i18n.euros(-s.saved) });

  return (
    <div className="stack">
      <p className="finding">{finding}</p>
      <SummaryKpis s={s} incomeChange={change(s.income, ps.income)} spentChange={change(s.spent, ps.spent)} rateNote={ps.income ? t('kpi.prevMonth', { pct: i18n.percent(ps.savingsRate) }) : ''} />
      <SpendingCard title={t('donut.monthTitle')} s={s} share={realAllocation(s)} lines={lines} />
      <TopSubcategories title={t('top.monthTitle')} subtitle={t('top.monthSub')} items={topSubcategories(list)} />
    </div>
  );
}
