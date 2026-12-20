import { BUCKETS } from '../../../core/categories';
import { MONTH_SHORT, monthsElapsed } from '../../../core/dates';
import { budgetLines, change, cumulativeSavings, goalPath, monthlySummaries, realAllocation, savingsLevel, summarize, topSubcategories, transactionsInPeriod, yearRecords } from '../../../core/stats';
import { ratio } from '../../../core/money';
import type { LiveState } from '../../../data';
import { CATEGORY_COLOR, COLORS, SAVINGS_LEVEL_COLOR } from '../../../styles/palette';
import { BarChart } from '../../charts/BarChart';
import { LineChart } from '../../charts/LineChart';
import { StackBar } from '../../charts/StackBar';
import { Card, Legend } from '../../components/Display';
import { euros, monthName, percent } from '../../format';
import { BudgetCard, SpendingDonut, SummaryKpis, TopSubcategories } from './shared';

export function YearStats({ data, year, now }: { data: LiveState; year: number; now: Date }) {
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

  return (
    <div className="stack">
      <p className="finding">
        {s.income ? (
          <>
            En {year} llevas <em>{euros(s.saved)}</em> ahorrados{goal ? `, el ${percent(ratio(s.saved, goal))} de tu objetivo` : ''}
          </>
        ) : (
          <>Sin datos en {year}</>
        )}
      </p>
      <SummaryKpis s={s} incomeChange={change(s.income, ps.income)} spentChange={change(s.spent, ps.spent)} rateNote="del año" />
      <Card title="Ingresos vs gastos" subtitle={`Mes a mes durante ${year}.`}>
        <BarChart label="Ingresos y gastos por mes" groups={months.map((m) => [m.income, m.spent])} labels={MONTH_SHORT.map((m) => m[0])} colors={[COLORS.sage, COLORS.terracotta]} />
        <Legend items={[{ color: COLORS.sage, label: 'Ingresos' }, { color: COLORS.terracotta, label: 'Gastos' }]} />
      </Card>
      <Card title="Ahorro acumulado" subtitle={goal ? `Objetivo: ${euros(goal)}. ${savedSoFar >= goal ? '¡Conseguido!' : `Te faltan ${euros(goal - savedSoFar)}.`}` : 'Fija un objetivo en Perfil.'}>
        <LineChart
          label="Ahorro acumulado frente al objetivo"
          labels={MONTH_SHORT}
          series={[
            { values: goalPath(goal), color: COLORS.gray400, dashed: true },
            { values: cumulative, color: COLORS.sage, area: true, marker: true },
          ]}
        />
        <Legend items={[{ color: COLORS.sage, label: 'Ahorro real' }, { color: COLORS.gray400, label: 'Camino al objetivo', dashed: true }]} />
      </Card>
      <Card title="Tasa de ahorro mensual" subtitle="Cuanto más verde, más ahorraste ese mes.">
        <div className="months num">
          {months.map((m, i) => {
            const level = savingsLevel(m);
            return (
              <div key={i} className="month-cell" style={{ background: SAVINGS_LEVEL_COLOR[level] }}>
                {MONTH_SHORT[i]}
                <b>{level === 'sin-datos' ? '–' : percent(m.savingsRate)}</b>
              </div>
            );
          })}
        </div>
      </Card>
      <Card title="Tu reparto real vs el plan" subtitle="Cómo se han repartido tus salidas comparado con tus porcentajes.">
        <div className="stack-label"><span>Plan</span></div>
        <StackBar label="Plan" parts={BUCKETS.map((b) => ({ name: b.name, color: CATEGORY_COLOR[b.id], value: profile.allocation[b.id] }))} />
        <div className="stack-label"><span>Real</span></div>
        <StackBar label="Real" parts={BUCKETS.map((b) => ({ name: b.name, color: CATEGORY_COLOR[b.id], value: real[b.id] }))} />
        <div className="donut-legend">
          {BUCKETS.map((b) => (
            <div key={b.id}>
              <i className="dot" style={{ background: CATEGORY_COLOR[b.id] }} />
              {b.name}
              <b className="num">
                {profile.allocation[b.id]} % → {Math.round(real[b.id])} %
              </b>
            </div>
          ))}
        </div>
      </Card>
      <BudgetCard title="Presupuesto anual" subtitle={`Sobre ${euros(s.budgetBase)} de ingresos.`} lines={budgetLines(s, profile.allocation)} />
      <SpendingDonut title={`Gastos de ${year}`} s={s} share={real} />
      {records && (
        <Card title="Récords del año">
          <div className="records num">
            <div className="record">
              <span className="label">Mejor mes</span>
              <b>{monthName(records.bestMonth.month)}</b>
              <span className="pos">+{euros(records.bestMonth.saved)} ahorrados</span>
            </div>
            <div className="record">
              <span className="label">Mes más caro</span>
              <b>{monthName(records.priciestMonth.month)}</b>
              <span className="neg">{euros(records.priciestMonth.spent)} gastados</span>
            </div>
            <div className="record">
              <span className="label">Gasto medio</span>
              <b>{euros(records.averageSpent)}</b>
              <span className="muted">al mes</span>
            </div>
            <div className="record">
              <span className="label">Ingreso medio</span>
              <b>{euros(records.averageIncome)}</b>
              <span className="muted">al mes</span>
            </div>
          </div>
        </Card>
      )}
      <TopSubcategories title={`Dónde más gastas en ${year}`} items={topSubcategories(transactionsInPeriod(txs, { year }))} />
    </div>
  );
}
