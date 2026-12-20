import { previousMonth, WEEKDAY_INITIALS, WEEKDAY_NAMES } from '../../../core/dates';
import { budgetLines, change, consumptionBudget, realAllocation, spendingPace, summarize, topSubcategories, transactionsInPeriod, weekdaySpending } from '../../../core/stats';
import type { LiveState } from '../../../data';
import { COLORS } from '../../../styles/palette';
import { BarChart } from '../../charts/BarChart';
import { LineChart } from '../../charts/LineChart';
import { Card, Legend } from '../../components/Display';
import { euros, monthName, percent } from '../../format';
import { BudgetCard, SpendingDonut, SummaryKpis, TopSubcategories } from './shared';

export function MonthStats({ data, year, month, now }: { data: LiveState; year: number; month: number; now: Date }) {
  const { transactions: txs, profile } = data;
  const s = summarize(txs, profile, { year, month }, now);
  const prev = previousMonth(year, month);
  const ps = summarize(txs, profile, prev, now);
  const lines = budgetLines(s, profile.allocation);
  const pace = spendingPace(txs, year, month, consumptionBudget(lines), now);
  const list = transactionsInPeriod(txs, { year, month });
  const week = weekdaySpending(list);

  const finding = !s.income ? (
    <>Sin ingresos registrados en {monthName(month)}</>
  ) : s.saved >= 0 ? (
    <>
      Este mes has ahorrado el <em>{percent(s.savingsRate)}</em> de lo que has ingresado
    </>
  ) : (
    <>
      Este mes has gastado <em>{euros(-s.saved)}</em> más de lo que entró
    </>
  );

  return (
    <div className="stack">
      <p className="finding">{finding}</p>
      <SummaryKpis s={s} incomeChange={change(s.income, ps.income)} spentChange={change(s.spent, ps.spent)} rateNote={ps.income ? `Mes anterior: ${percent(ps.savingsRate)}` : ''} />
      <Card
        title="Ritmo de gasto"
        subtitle={
          pace.isCurrentMonth ? (
            <>A este ritmo cerrarás el mes en <b>{euros(pace.projection)}</b> de {euros(pace.budget)} de presupuesto.</>
          ) : (
            <>Gastaste {euros(pace.spentSoFar)} de {euros(pace.budget)} de presupuesto.</>
          )
        }
      >
        <LineChart
          label="Gasto acumulado del mes frente al ritmo ideal"
          labels={pace.ideal.map((_, i) => String(i + 1))}
          series={[
            { values: pace.ideal, color: COLORS.gray400, dashed: true },
            { values: pace.cumulative, color: COLORS.terracotta, area: true, marker: true },
          ]}
        />
        <Legend items={[{ color: COLORS.terracotta, label: 'Gasto acumulado' }, { color: COLORS.gray400, label: 'Ritmo ideal', dashed: true }]} />
      </Card>
      <BudgetCard title="Presupuesto por categoría" subtitle={`Gastado frente a tu reparto de ${euros(s.budgetBase)}.`} lines={lines} />
      <SpendingDonut title="¿En qué se va el dinero?" s={s} share={realAllocation(s)} />
      <TopSubcategories title="Dónde más gastas" subtitle="Subcategorías con más peso este mes." items={topSubcategories(list)} />
      <Card title="Por día de la semana" subtitle={week.maxIndex === null ? 'Sin datos' : `El ${WEEKDAY_NAMES[week.maxIndex]} es tu día más caro.`}>
        <BarChart label="Gasto por día de la semana" groups={week.totals.map((v) => [v])} labels={WEEKDAY_INITIALS} colors={[COLORS.yellow]} highlight={week.maxIndex} />
      </Card>
    </div>
  );
}
