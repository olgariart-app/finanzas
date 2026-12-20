// Calendario mensual: intensidad de gasto por día y movimientos del día elegido.
import { useState } from 'react';
import { daysInMonth, isoDate, nextMonth, previousMonth, toISODate, weekdayMondayFirst } from '../../core/dates';
import { dayTotals, spendIntensity, summarize, sortRecentFirst } from '../../core/stats';
import type { ISODate, Transaction } from '../../core/types';
import type { LiveState } from '../../data';
import { COLORS, SPEND_SCALE } from '../../styles/palette';
import { PeriodNav } from '../components/Controls';
import { Card, Kpi, ScreenHeader } from '../components/Display';
import { Icon } from '../components/Icon';
import { TransactionList } from '../components/TransactionList';
import { useI18n } from '../i18n';

type Props = { data: LiveState; now: Date; onSelect: (t: Transaction) => void; onAddOn: (d: ISODate) => void };

export function CalendarScreen({ data, now, onSelect, onAddOn }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const today = toISODate(now);
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selected, setSelected] = useState<ISODate>(today);
  const move = (p: { year: number; month: number }) => {
    setYear(p.year);
    setMonth(p.month);
  };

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
    <main className="screen">
      <ScreenHeader kicker={t('cal.kicker')} title={t('cal.title')} />
      <PeriodNav label={i18n.monthYear(year, month)} onPrev={() => move(previousMonth(year, month))} onNext={() => move(nextMonth(year, month))} />
      <div className="stack">
        <div className="kpis kpis-3 num">
          <Kpi label={t('kpi.income')} value={i18n.eurosShort(s.income)} color={COLORS.sage} />
          <Kpi label={t('kpi.spent')} value={i18n.eurosShort(s.spent)} color={COLORS.terracotta} />
          <Kpi label={t('kpi.setAside')} value={i18n.eurosShort(s.setAside)} color={COLORS.blue} />
        </div>
        <Card>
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
          <button className="btn btn-block" style={{ marginTop: dayList.length ? 16 : 0 }} onClick={() => onAddOn(selected)}>
            <Icon name="plus" size={18} /> {t('cal.addOnDay')}
          </button>
        </Card>
      </div>
    </main>
  );
}
