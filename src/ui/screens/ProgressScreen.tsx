// Progreso: estadísticas del mes y del año.
import { useState } from 'react';
import { nextMonth, previousMonth } from '../../core/dates';
import type { LiveState } from '../../data';
import { PeriodNav, Segmented } from '../components/Controls';
import { ScreenHeader } from '../components/Display';
import { monthName } from '../format';
import { MonthStats } from './stats/MonthStats';
import { YearStats } from './stats/YearStats';

export function ProgressScreen({ data, now }: { data: LiveState; now: Date }) {
  const [scope, setScope] = useState<'m' | 'y'>('m');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const move = (dir: -1 | 1) => {
    if (scope === 'y') return setYear((y) => y + dir);
    const p = dir < 0 ? previousMonth(year, month) : nextMonth(year, month);
    setYear(p.year);
    setMonth(p.month);
  };
  return (
    <main className="screen">
      <ScreenHeader kicker="Tu balance" title="Progreso" />
      <Segmented
        label="Periodo"
        value={scope}
        onChange={setScope}
        options={[
          { value: 'm', label: 'Este mes' },
          { value: 'y', label: 'Este año' },
        ]}
      />
      <PeriodNav label={scope === 'y' ? String(year) : `${monthName(month)} ${year}`} onPrev={() => move(-1)} onNext={() => move(1)} />
      {scope === 'm' ? <MonthStats data={data} year={year} month={month} now={now} /> : <YearStats data={data} year={year} now={now} />}
    </main>
  );
}
