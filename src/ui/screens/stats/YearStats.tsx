import { BUCKETS } from '../../../core/categories';
import { monthsElapsed } from '../../../core/dates';
import { budgetLines, change, cumulativeSavings, goalPath, monthlySummaries, realAllocation, savingsLevel, summarize, topSubcategories, transactionsInPeriod, yearRecords } from '../../../core/stats';
import { ratio } from '../../../core/money';
import type { LiveState } from '../../../data';
import { CATEGORY_COLOR, COLORS, SAVINGS_LEVEL_COLOR } from '../../../styles/palette';
import { BarChart } from '../../charts/BarChart';
import { LineChart } from '../../charts/LineChart';
import { StackBar } from '../../charts/StackBar';
import { Card, Legend } from '../../components/Display';
import { useI18n } from '../../i18n';
import { BudgetCard, SpendingDonut, SummaryKpis, TopSubcategories } from './shared';

export function YearStats({ data, year, now }: { data: LiveState; year: number; now: Date }) {
  const i18n = useI18n();
  const { t } = i18n;
  const { transactions: txs, profile } = data;
  const s = summarize(txs, profile, { year }, now);
  const ps = summarize(txs, profile, { year: year - 1 }, now);
  const months = monthlySummaries(txs, profile, year, now);
  const elapsed = monthsElapsed(year, now);
  const cumulative = cumulativeSavings(months, elapsed);
  const savedSoFar = [...cumulative].reverse().find((v) => v !== null) ?? 0;
  const goal = profile.annualSavingsGoal;
  const records = yearRecords(months, s, elapsed);
  const real = realAllocation(s);
  const monthLabels = Array.from({ length: 12 }, (_, i) => i18n.monthShort(i));

  return (
    <div className="stack">
      <p className="finding">
        {!s.income
          ? t('finding.yearNoData', { year })
          : goal
            ? i18n.rich('finding.yearSavedGoal', { year, amount: i18n.euros(s.saved), pct: i18n.percent(ratio(s.saved, goal)) })
            : i18n.rich('finding.yearSaved', { year, amount: i18n.euros(s.saved) })}
      </p>
      <SummaryKpis s={s} incomeChange={change(s.income, ps.income)} spentChange={change(s.spent, ps.spent)} rateNote={t('kpi.ofYear')} />
      <Card title={t('year.flowTitle')} subtitle={t('year.flowSub', { year })}>
        <BarChart label={t('year.flowAria')} groups={months.map((m) => [m.income, m.spent])} labels={i18n.monthInitials()} colors={[COLORS.sage, COLORS.terracotta]} />
        <Legend items={[{ color: COLORS.sage, label: t('year.legendIncome') }, { color: COLORS.terracotta, label: t('year.legendExpenses') }]} />
      </Card>
      <Card
        title={t('year.savedTitle')}
        subtitle={goal ? `${t('year.goal', { goal: i18n.euros(goal) })} ${savedSoFar >= goal ? t('year.goalDone') : t('year.goalLeft', { amount: i18n.euros(goal - savedSoFar) })}` : t('year.noGoal')}
      >
        <LineChart
          label={t('year.savedAria')}
          labels={monthLabels}
          series={[
            { values: goalPath(goal), color: COLORS.gray400, dashed: true },
            { values: cumulative, color: COLORS.sage, area: true, marker: true },
          ]}
        />
        <Legend items={[{ color: COLORS.sage, label: t('year.legendSaved') }, { color: COLORS.gray400, label: t('year.legendGoal'), dashed: true }]} />
      </Card>
      <Card title={t('year.rateTitle')} subtitle={t('year.rateSub')}>
        <div className="months num">
          {months.map((m, i) => {
            const level = savingsLevel(m);
            return (
              <div key={i} className={`month-cell level-${level}`} style={{ background: SAVINGS_LEVEL_COLOR[level] }}>
                {monthLabels[i]}
                <b>{level === 'sin-datos' ? '–' : i18n.percent(m.savingsRate)}</b>
              </div>
            );
          })}
        </div>
      </Card>
      <Card title={t('year.allocTitle')} subtitle={t('year.allocSub')}>
        <div className="stack-label"><span>{t('year.allocPlan')}</span></div>
        <StackBar label={t('year.allocPlan')} parts={BUCKETS.map((b) => ({ name: i18n.category(b.id), color: CATEGORY_COLOR[b.id], value: profile.allocation[b.id] }))} />
        <div className="stack-label"><span>{t('year.allocReal')}</span></div>
        <StackBar label={t('year.allocReal')} parts={BUCKETS.map((b) => ({ name: i18n.category(b.id), color: CATEGORY_COLOR[b.id], value: real[b.id] }))} />
        <div className="donut-legend">
          {BUCKETS.map((b) => (
            <div key={b.id}>
              <i className="dot" style={{ background: CATEGORY_COLOR[b.id] }} />
              <span>{i18n.category(b.id)}</span>
              <b className="num">
                {i18n.percent(profile.allocation[b.id] / 100)} → {i18n.percent(real[b.id] / 100)}
              </b>
            </div>
          ))}
        </div>
      </Card>
      <BudgetCard title={t('budget.yearTitle')} subtitle={t('budget.yearSub', { amount: i18n.euros(s.budgetBase) })} lines={budgetLines(s, profile.allocation)} />
      <SpendingDonut title={t('donut.yearTitle', { year })} s={s} share={real} />
      {records && (
        <Card title={t('records.title')}>
          <div className="records num">
            <div className="record">
              <span className="label">{t('records.best')}</span>
              <b>{i18n.capitalize(i18n.monthName(records.bestMonth.month))}</b>
              <span className="pos">{t('records.bestValue', { amount: i18n.euros(records.bestMonth.saved) })}</span>
            </div>
            <div className="record">
              <span className="label">{t('records.priciest')}</span>
              <b>{i18n.capitalize(i18n.monthName(records.priciestMonth.month))}</b>
              <span className="neg">{t('records.priciestValue', { amount: i18n.euros(records.priciestMonth.spent) })}</span>
            </div>
            <div className="record">
              <span className="label">{t('records.avgSpent')}</span>
              <b>{i18n.euros(records.averageSpent)}</b>
              <span className="muted">{t('common.perMonth')}</span>
            </div>
            <div className="record">
              <span className="label">{t('records.avgIncome')}</span>
              <b>{i18n.euros(records.averageIncome)}</b>
              <span className="muted">{t('common.perMonth')}</span>
            </div>
          </div>
        </Card>
      )}
      <TopSubcategories title={t('top.yearTitle', { year })} items={topSubcategories(transactionsInPeriod(txs, { year }))} />
    </div>
  );
}
