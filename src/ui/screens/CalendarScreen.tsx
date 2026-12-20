// Calendario: vista mensual (intensidad de gasto por día y movimientos del día elegido) y
// vista anual (resumen compacto de los doce meses con datos reales).
import { useState } from 'react';
import { daysInMonth, isoDate, monthsElapsed, nextMonth, previousMonth, toISODate, weekdayMondayFirst } from '../../core/dates';
import { cumulativeSavings, dayTotals, monthlyActivity, monthlySummaries, mostActiveMonths, spendIntensity, summarize, sortRecentFirst } from '../../core/stats';
import type { ISODate, Transaction } from '../../core/types';
import type { LiveState } from '../../data';
import { COLORS, SPEND_SCALE } from '../../styles/palette';
import { LineChart } from '../charts/LineChart';
import { PeriodNav, Segmented } from '../components/Controls';
import { Card, Kpi, ScreenHeader } from '../components/Display';
import { TransactionList } from '../components/TransactionList';
import { useI18n } from '../i18n';

type Props = { data: LiveState; now: Date; onSelect: (t: Transaction) => void };

export function CalendarScreen({ data, now, onSelect }: Props) {
  const { t } = useI18n();
  const [view, setView] = useState<'month' | 'year'>('month');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const openMonth = (m: number) => {
    setMonth(m);
    setView('month');
  };
  return (
    <main className="screen">
      <ScreenHeader kicker={t('cal.kicker')} title={t('cal.title')} />
      <Segmented label={t('cal.viewLabel')} value={view} onChange={setView} options={[{ value: 'month', label: t('cal.monthly') }, { value: 'year', label: t('cal.yearly') }]} />
      {view === 'month' ? (
        <MonthView data={data} now={now} year={year} month={month} onMove={(p) => { setYear(p.year); setMonth(p.month); }} onSelect={onSelect} />
      ) : (
        <YearView data={data} now={now} year={year} onYear={setYear} onOpenMonth={openMonth} />
      )}
    </main>
  );
}

function MonthView({ data, now, year, month, onMove, onSelect }: { data: LiveState; now: Date; year: number; month: number; onMove: (p: { year: number; month: number }) => void; onSelect: (t: Transaction) => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const today = toISODate(now);
  const [selected, setSelected] = useState<ISODate>(today);
  const s = summarize(data.transactions, data.profile, { year, month }, now);
  const totals = dayTotals(data.transactions, year, month);
  const maxSpent = Math.max(0, ...[...totals.values()].map((d) => d.spent));
  const days = daysInMonth(year, month);
  const blanks = weekdayMondayFirst(isoDate(year, month, 1));
  const dayList = sortRecentFirst(data.transactions.filter((x) => x.date === selected));
  const sel = totals.get(selected);
  const daySummary = [
    dayList.length ? i18n.count('cal.count', dayList.length) : t('cal.none'),
    sel?.spent ? i18n.signedEuros(sel.spent, 'gasto') : '',
    sel?.income ? i18n.signedEuros(sel.income, 'ingreso') : '',
  ].filter(Boolean).join(' · ');

  return (
    <>
      <PeriodNav label={i18n.monthYear(year, month)} onPrev={() => onMove(previousMonth(year, month))} onNext={() => onMove(nextMonth(year, month))} />
      <div className="stack">
        <div className="kpis kpis-3 num">
          <Kpi label={t('kpi.income')} value={i18n.eurosShort(s.income)} color={COLORS.sage} />
          <Kpi label={t('kpi.spent')} value={i18n.eurosShort(s.spent)} color={COLORS.terracotta} />
          <Kpi label={t('kpi.setAside')} value={i18n.eurosShort(s.setAside)} color={COLORS.blue} />
        </div>
        <Card className="card-primary">
          <div className="calendar" role="grid" aria-label={i18n.monthYear(year, month)}>
            {i18n.weekdayInitials().map((d, i) => (
              <div key={i} className="weekday">{d}</div>
            ))}
            {Array.from({ length: blanks }, (_, i) => (
              <div key={`b${i}`} className="day is-blank" />
            ))}
            {Array.from({ length: days }, (_, i) => {
              const d = isoDate(year, month, i + 1);
              const x = totals.get(d);
              const level = spendIntensity(x?.spent ?? 0, maxSpent);
              const isSel = d === selected;
              const aria = (x?.spent ? t('cal.daySpent', { date: i18n.longDate(d), amount: i18n.euros(x.spent) }) : i18n.longDate(d)) + (x?.income ? t('cal.dayIncome') : '');
              return (
                <button
                  key={d}
                  className={`day num ${d === today ? 'is-today' : ''} ${level === 3 ? 'is-hot' : ''}`}
                  aria-pressed={isSel}
                  aria-label={aria}
                  style={!isSel && level !== -1 ? { background: SPEND_SCALE[level as 0 | 1 | 2 | 3] } : undefined}
                  onClick={() => setSelected(d)}
                >
                  {x?.income ? <span className="income-dot" /> : null}
                  {i + 1}
                  {x?.spent ? <small>{Math.round(x.spent / 100)}€</small> : null}
                </button>
              );
            })}
          </div>
          <div className="scale">
            <span>{t('cal.less')}</span>
            {SPEND_SCALE.map((c) => (
              <i key={c} style={{ background: c }} />
            ))}
            <span>{t('cal.more')}</span>
            <span className="scale-income">
              <i style={{ width: 6, height: 6, background: COLORS.sage }} /> {t('cal.incomeLegend')}
            </span>
          </div>
        </Card>
        <Card title={selected === today ? t('cal.today') : i18n.longDate(selected)} subtitle={daySummary}>
          {dayList.length > 0 && <TransactionList items={dayList} onSelect={onSelect} empty="" />}
        </Card>
      </div>
    </>
  );
}

function YearView({ data, now, year, onYear, onOpenMonth }: { data: LiveState; now: Date; year: number; onYear: (y: number) => void; onOpenMonth: (m: number) => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const months = monthlySummaries(data.transactions, data.profile, year, now);
  const activity = monthlyActivity(data.transactions, year);
  const busiest = mostActiveMonths(activity);
  const total = summarize(data.transactions, data.profile, { year }, now);
  const elapsed = monthsElapsed(year, now);
  const cumulative = cumulativeSavings(months, elapsed);
  // Escala común de las barras de balance: el mayor balance (en valor absoluto) del año.
  const maxBalance = Math.max(1, ...months.map((m, i) => (activity[i] ? Math.abs(m.saved) : 0)));
  const hasData = activity.some((c) => c > 0);

  return (
    <>
      <PeriodNav label={String(year)} onPrev={() => onYear(year - 1)} onNext={() => onYear(year + 1)} />
      <div className="stack">
        <div className="kpis kpis-3 num">
          <Kpi label={t('kpi.income')} value={i18n.eurosShort(total.income)} color={COLORS.sage} />
          <Kpi label={t('kpi.spent')} value={i18n.eurosShort(total.spent)} color={COLORS.terracotta} />
          <Kpi label={t('calYear.balance')} value={i18n.eurosShort(total.saved)} color={COLORS.blue} />
        </div>
        <Card className="card-primary" title={t('calYear.monthsTitle')} subtitle={hasData ? t('calYear.monthsSub') : t('calYear.empty', { year })}>
          <div className="year-grid">
            {months.map((m, i) => {
              const active = activity[i] > 0;
              const name = i18n.capitalize(i18n.monthName(i));
              return (
                <button
                  key={i}
                  className={`year-month ${active ? '' : 'is-empty'} ${busiest.includes(i) ? 'is-busy' : ''}`}
                  aria-label={active ? t('calYear.openMonth', { month: name, income: i18n.euros(m.income), spent: i18n.euros(m.spent), balance: i18n.euros(m.saved) }) : `${name}: ${t('calYear.noData')}`}
                  onClick={() => onOpenMonth(i)}
                >
                  <span className="year-month-name">
                    {i18n.monthShort(i)}
                    {busiest.includes(i) && <i className="busy-dot" aria-hidden="true" />}
                  </span>
                  {active ? (
                    <>
                      <span className="year-month-row pos num">+{i18n.eurosShort(m.income)}</span>
                      <span className="year-month-row num">−{i18n.eurosShort(m.spent)}</span>
                      <span className="balance-bar" aria-hidden="true">
                        <i className={m.saved >= 0 ? 'up' : 'down'} style={{ width: `${(Math.abs(m.saved) / maxBalance) * 100}%` }} />
                      </span>
                      <b className={`num ${m.saved >= 0 ? 'pos' : 'neg'}`}>{m.saved >= 0 ? '+' : '−'}{i18n.eurosShort(Math.abs(m.saved))}</b>
                    </>
                  ) : (
                    <span className="year-month-row muted">{t('calYear.noData')}</span>
                  )}
                </button>
              );
            })}
          </div>
          {busiest.length > 0 && (
            <p className="year-busy">
              <i className="busy-dot" aria-hidden="true" /> {t('calYear.activeSub', { months: busiest.map((m) => i18n.monthName(m)).join(', ') })}
            </p>
          )}
        </Card>
        {hasData && elapsed > 0 && (
          <Card title={t('calYear.savedTitle')} subtitle={t('calYear.savedSub', { year })}>
            <LineChart label={t('calYear.savedAria')} labels={Array.from({ length: 12 }, (_, i) => i18n.monthShort(i))} series={[{ values: cumulative, color: COLORS.sage, area: true, marker: true }]} />
          </Card>
        )}
      </div>
    </>
  );
}
