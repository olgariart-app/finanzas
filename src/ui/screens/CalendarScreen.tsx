// Calendario mensual: intensidad de gasto por día y movimientos del día elegido.
import { useState } from 'react';
import { daysInMonth, isoDate, nextMonth, previousMonth, toISODate, WEEKDAY_INITIALS, weekdayMondayFirst } from '../../core/dates';
import { dayTotals, spendIntensity, summarize, sortRecentFirst } from '../../core/stats';
import type { ISODate, Transaction } from '../../core/types';
import type { LiveState } from '../../data';
import { COLORS, SPEND_SCALE } from '../../styles/palette';
import { PeriodNav } from '../components/Controls';
import { Card, Kpi, ScreenHeader } from '../components/Display';
import { Icon } from '../components/Icon';
import { TransactionList } from '../components/TransactionList';
import { euros, eurosShort, longDate, monthName, signedEuros } from '../format';

type Props = { data: LiveState; now: Date; onSelect: (t: Transaction) => void; onAddOn: (d: ISODate) => void };

export function CalendarScreen({ data, now, onSelect, onAddOn }: Props) {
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
  const dayList = sortRecentFirst(data.transactions.filter((t) => t.date === selected));
  const sel = totals.get(selected);

  return (
    <main className="screen">
      <ScreenHeader kicker="Día a día" title="Calendario" />
      <PeriodNav label={`${monthName(month)} ${year}`} onPrev={() => move(previousMonth(year, month))} onNext={() => move(nextMonth(year, month))} />
      <div className="stack">
        <div className="kpis kpis-3 num">
          <Kpi label="Ingresos" value={eurosShort(s.income)} color={COLORS.sage} />
          <Kpi label="Gastado" value={eurosShort(s.spent)} color={COLORS.terracotta} />
          <Kpi label="Ahorrado" value={eurosShort(s.setAside)} color={COLORS.blue} />
        </div>
        <Card>
          <div className="calendar" role="grid" aria-label={`${monthName(month)} ${year}`}>
            {WEEKDAY_INITIALS.map((d) => (
              <div key={d} className="weekday">{d}</div>
            ))}
            {Array.from({ length: blanks }, (_, i) => (
              <div key={`b${i}`} className="day is-blank" />
            ))}
            {Array.from({ length: days }, (_, i) => {
              const d = isoDate(year, month, i + 1);
              const t = totals.get(d);
              const level = spendIntensity(t?.spent ?? 0, maxSpent);
              const isSel = d === selected;
              return (
                <button
                  key={d}
                  className={`day num ${d === today ? 'is-today' : ''}`}
                  aria-pressed={isSel}
                  aria-label={`${longDate(d)}${t?.spent ? `, gastado ${euros(t.spent)}` : ''}${t?.income ? ', con ingreso' : ''}`}
                  style={!isSel && level !== -1 ? { background: SPEND_SCALE[level as 0 | 1 | 2 | 3], color: level === 3 ? "#fff" : undefined } : undefined}
                  onClick={() => setSelected(d)}
                >
                  {t?.income ? <span className="income-dot" /> : null}
                  {i + 1}
                  {t?.spent ? <small style={level === 3 && !isSel ? { color: '#fff' } : undefined}>{Math.round(t.spent / 100)}€</small> : null}
                </button>
              );
            })}
          </div>
          <div className="scale">
            <span>Menos</span>
            {SPEND_SCALE.map((c) => (
              <i key={c} style={{ background: c }} />
            ))}
            <span>Más gasto</span>
            <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <i style={{ width: 6, height: 6, background: COLORS.sage }} /> Ingreso
            </span>
          </div>
        </Card>
        <Card
          title={selected === today ? 'Hoy' : longDate(selected)}
          subtitle={dayList.length ? `${dayList.length} movimiento${dayList.length > 1 ? 's' : ''}${sel?.spent ? ` · ${signedEuros(sel.spent, 'gasto')}` : ''}${sel?.income ? ` · ${signedEuros(sel.income, 'ingreso')}` : ''}` : 'Sin movimientos'}
        >
          {dayList.length > 0 && <TransactionList items={dayList} onSelect={onSelect} empty="" />}
          <button className="btn btn-block" style={{ marginTop: dayList.length ? 16 : 0 }} onClick={() => onAddOn(selected)}>
            <Icon name="plus" size={18} /> Añadir en este día
          </button>
        </Card>
      </div>
    </main>
  );
}
