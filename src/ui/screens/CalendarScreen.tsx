// Calendario: vista mensual (intensidad de gasto por día y movimientos del día elegido) y
// vista anual (resumen compacto de los doce meses con datos reales). Desde un día ya pasado,
// también de meses anteriores, se puede añadir un movimiento con esa fecha real.
import { useEffect, useState } from 'react';
import { daysInMonth, isoDate, nextMonth, previousMonth, toISODate, weekdayMondayFirst } from '../../core/dates';
import { dayTotals, monthlyActivity, monthlySummaries, spendIntensity, summarize, sortRecentFirst, incomeMinusSpent } from '../../core/stats';
import type { ISODate, Transaction } from '../../core/types';
import type { LiveState } from '../../data';
import { COLORS, SPEND_SCALE } from '../../styles/palette';
import { PeriodNav, Segmented } from '../components/Controls';
import { Card, Kpi, ScreenHeader } from '../components/Display';
import { TransactionList } from '../components/TransactionList';
import { Icon } from '../components/Icon';
import { useI18n } from '../i18n';

type Props = { data: LiveState; now: Date; onSelect: (t: Transaction) => void; onAdd: (date: ISODate) => void; onSeeMonth: (year: number, month: number) => void };

export function CalendarScreen({ data, now, onSelect, onAdd, onSeeMonth }: Props) {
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
        <MonthView data={data} now={now} year={year} month={month} onMove={(p) => { setYear(p.year); setMonth(p.month); }} onSelect={onSelect} onAdd={onAdd} onSeeMonth={onSeeMonth} />
      ) : (
        <YearView data={data} now={now} year={year} onYear={setYear} onOpenMonth={openMonth} />
      )}
    </main>
  );
}

type MonthProps = { data: LiveState; now: Date; year: number; month: number; onMove: (p: { year: number; month: number }) => void } & Pick<Props, 'onSelect' | 'onAdd' | 'onSeeMonth'>;

function MonthView({ data, now, year, month, onMove, onSelect, onAdd, onSeeMonth }: MonthProps) {
  const i18n = useI18n();
  const { t } = i18n;
  const today = toISODate(now);
  const [selected, setSelected] = useState<ISODate>(today);
  // Al cambiar de mes se elige hoy (si es este mes) o el día 1.
  useEffect(() => {
    setSelected((cur) => (cur.startsWith(isoDate(year, month, 1).slice(0, 8)) ? cur : today.startsWith(isoDate(year, month, 1).slice(0, 8)) ? today : isoDate(year, month, 1)));
  }, [year, month, today]);
  // El calendario usa meses naturales (su cuadrícula), aunque el mes financiero empiece otro día.
  const s = summarize(data.transactions, data.profile, { year, month, startDay: 1 }, now);
  const totals = dayTotals(data.transactions, data.profile.categories, year, month);
  const maxSpent = Math.max(0, ...[...totals.values()].map((d) => d.spent));
  const days = daysInMonth(year, month);
  const blanks = (weekdayMondayFirst(isoDate(year, month, 1)) + (i18n.weekStartsOn === 0 ? 1 : 0)) % 7;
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
          <Kpi label={t('kpi.monthSaving')} value={`${incomeMinusSpent(s) < 0 ? '−' : ''}${i18n.eurosShort(Math.abs(incomeMinusSpent(s)))}`} color={incomeMinusSpent(s) < 0 ? COLORS.terracotta : COLORS.blue} />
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
          {selected <= today ? (
            <button className="btn btn-block" style={{ marginTop: dayList.length ? 12 : 0 }} onClick={() => onAdd(selected)}>
              <Icon name="plus" size={17} /> {t('cal.addHere')}
            </button>
          ) : (
            <p className="card-sub">{t('cal.futureDay')}</p>
          )}
        </Card>
        <button className="link-btn link-center" onClick={() => onSeeMonth(year, month)}>
          {t('cal.monthMovements')} <Icon name="chevron-right" size={16} />
        </button>
      </div>
    </>
  );
}

function YearView({ data, now, year, onYear, onOpenMonth }: { data: LiveState; now: Date; year: number; onYear: (y: number) => void; onOpenMonth: (m: number) => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const months = monthlySummaries(data.transactions, data.profile, year, now, 1);
  const activity = monthlyActivity(data.transactions, year);
  const total = summarize(data.transactions, data.profile, { year, startDay: 1 }, now);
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
              const tone = !active ? 'is-empty' : m.saved < 0 ? 'is-neg' : 'is-pos';
              return (
                <button
                  key={i}
                  className={`year-month ${tone}`}
                  aria-label={active ? t('calYear.openMonth', { month: name, income: i18n.euros(m.income), spent: i18n.euros(m.spent), balance: i18n.euros(m.saved) }) : `${name}: ${t('calYear.noData')}`}
                  onClick={() => onOpenMonth(i)}
                >
                  <span className="year-month-name">{i18n.monthShort(i)}</span>
                  <b className="num">{active ? `${m.saved < 0 ? '−' : '+'}${i18n.eurosShort(Math.abs(m.saved))}` : '–'}</b>
                </button>
              );
            })}
          </div>
        </Card>
      </div>
    </>
  );
}
