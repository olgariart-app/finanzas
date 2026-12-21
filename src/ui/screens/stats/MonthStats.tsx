import type { ReactNode } from 'react';
import { previousMonth } from '../../../core/dates';
import { monthInsights, type Insight } from '../../../core/insights';
import type { TxFilter } from '../../../core/search';
import { budgetLines, change, realAllocation, summarize, topSubcategories, transactionsInPeriod } from '../../../core/stats';
import type { LiveState } from '../../../data';
import { Card } from '../../components/Display';
import { Icon } from '../../components/Icon';
import type { IconName } from '../../components/iconPaths';
import { useI18n } from '../../i18n';
import { SpendingCard, SummaryKpis, TopSubcategories } from './shared';

type Props = { data: LiveState; year: number; month: number; now: Date; onSeeTransactions: (f: Partial<TxFilter>) => void };

export function MonthStats({ data, year, month, now, onSeeTransactions }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const { transactions: txs, profile } = data;
  const s = summarize(txs, profile, { year, month }, now);
  const ps = summarize(txs, profile, previousMonth(year, month), now);
  const lines = budgetLines(s, profile.allocation, profile.categories);
  const list = transactionsInPeriod(txs, { year, month, startDay: profile.monthStartDay });
  const insights = monthInsights(txs, profile, year, month, now);
  const period = { kind: 'month' as const, year, month };

  return (
    <div className="stack">
      <Insights items={insights} onSee={(f) => onSeeTransactions({ period, ...f })} />
      <SummaryKpis s={s} incomeChange={change(s.income, ps.income)} spentChange={change(s.spent, ps.spent)} rateNote={ps.income ? t('kpi.prevMonth', { pct: i18n.percent(ps.savingsRate) }) : ''} />
      <SpendingCard title={t('donut.monthTitle')} s={s} share={realAllocation(s)} lines={lines} />
      <TopSubcategories title={t('top.monthTitle')} subtitle={t('top.monthSub')} items={topSubcategories(list, profile.categories)} />
    </div>
  );
}

/** Hasta tres observaciones del mes, en texto. Las que tienen movimientos detrás llevan acceso a ellos. */
function Insights({ items, onSee }: { items: Insight[]; onSee: (f: Partial<TxFilter>) => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const view = (x: Insight): { icon: IconName; text: ReactNode; tone?: 'pos' | 'neg'; filter?: Partial<TxFilter> } => {
    switch (x.code) {
      case 'gasto-menos':
        return { icon: 'trending-down', tone: 'pos', text: i18n.rich(x.partial ? 'insight.spendLessSoFar' : 'insight.spendLess', { amount: i18n.euros(x.amount) }), filter: { type: 'gasto' } };
      case 'gasto-mas':
        return { icon: 'trending-up', tone: 'neg', text: i18n.rich(x.partial ? 'insight.spendMoreSoFar' : 'insight.spendMore', { amount: i18n.euros(x.amount) }), filter: { type: 'gasto' } };
      case 'gasto-igual':
        return { icon: 'minus', text: t(x.partial ? 'insight.spendSameSoFar' : 'insight.spendSame'), filter: { type: 'gasto' } };
      case 'ahorro-mas':
        return { icon: 'piggy-bank', tone: 'pos', text: i18n.rich('insight.savedMore', { amount: i18n.euros(x.amount) }) };
      case 'ahorro-menos':
        return { icon: 'piggy-bank', tone: 'neg', text: i18n.rich('insight.savedLess', { amount: i18n.euros(x.amount) }) };
      case 'tasa-ahorro':
        return { icon: 'piggy-bank', tone: 'pos', text: i18n.rich(x.partial ? 'insight.rateSoFar' : 'insight.rate', { pct: i18n.percent(x.rate) }) };
      case 'deficit':
        return { icon: 'circle-alert', tone: 'neg', text: i18n.rich(x.partial ? 'insight.deficitSoFar' : 'insight.deficit', { amount: i18n.euros(x.amount) }), filter: { type: 'gasto' } };
      case 'sin-ingresos':
        return { icon: 'wallet', text: t('insight.noIncome') };
      case 'categoria-principal':
        return { icon: 'chart-pie', text: i18n.rich('insight.top', { category: i18n.category(x.bucketId), pct: i18n.percent(x.share) }), filter: { categoryId: x.bucketId } };
      case 'sin-datos':
        return { icon: 'calendar-days', text: t('insight.noData') };
    }
  };
  return (
    <Card className="card-primary insights" title={t('insights.title')}>
      <ul className="insight-list">
        {items.map((x) => {
          const v = view(x);
          const body = (
            <>
              <span className={`insight-icon ${v.tone ?? ''}`}>
                <Icon name={v.icon} size={18} />
              </span>
              <span className="insight-text">{v.text}</span>
              {v.filter && <Icon name="chevron-right" size={18} className="insight-go" />}
            </>
          );
          return (
            <li key={x.code}>
              {v.filter ? (
                <button className="insight" title={t('insights.see')} onClick={() => onSee(v.filter!)}>
                  {body}
                </button>
              ) : (
                <div className="insight">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
