// Progreso: estadísticas del mes y del año.
import { useState } from 'react';
import { financialMonthOf, toISODate } from '../../core/dates';
import { nextMonth, previousMonth } from '../../core/dates';
import type { TxFilter } from '../../core/search';
import type { LiveState } from '../../data';
import { PeriodNav, Segmented } from '../components/Controls';
import { ScreenHeader } from '../components/Display';
import { useI18n } from '../i18n';
import { MonthStats } from './stats/MonthStats';
import { YearStats } from './stats/YearStats';

export function ProgressScreen({ data, now, onSeeTransactions }: { data: LiveState; now: Date; onSeeTransactions: (f: Partial<TxFilter>) => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const [scope, setScope] = useState<'m' | 'y'>('m');
  // Empieza en el mes financiero en curso (puede empezar otro día que el 1).
  const start = financialMonthOf(toISODate(now), data.profile.monthStartDay);
  const [year, setYear] = useState(start.year);
  const [month, setMonth] = useState(start.month);
  const move = (dir: -1 | 1) => {
    if (scope === 'y') return setYear((y) => y + dir);
    const p = dir < 0 ? previousMonth(year, month) : nextMonth(year, month);
    setYear(p.year);
    setMonth(p.month);
  };
  /** Desde «Tasa de ahorro» del año: abre el análisis de ese mes (mismo año) y sube arriba. */
  const openMonth = (m: number) => {
    setMonth(m);
    setScope('m');
    requestAnimationFrame(() => document.querySelector('.panel:not([inert])')?.scrollTo({ top: 0, behavior: 'smooth' }));
  };
  return (
    <main className="screen">
      <ScreenHeader kicker={t('stats.kicker')} title={t('stats.title')} />
      <Segmented
        label={t('stats.period')}
        value={scope}
        onChange={setScope}
        options={[
          { value: 'm', label: t('stats.thisMonth') },
          { value: 'y', label: t('stats.thisYear') },
        ]}
      />
      <PeriodNav label={scope === 'y' ? String(year) : i18n.monthYear(year, month)} onPrev={() => move(-1)} onNext={() => move(1)} />
      {scope === 'm' ? <MonthStats data={data} year={year} month={month} now={now} onSeeTransactions={onSeeTransactions} /> : <YearStats data={data} year={year} now={now} onOpenMonth={openMonth} />}
    </main>
  );
}
