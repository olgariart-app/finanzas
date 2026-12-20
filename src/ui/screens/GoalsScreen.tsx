// Ahorro: meta anual y objetivos de ahorro. Los objetivos van aparte de los movimientos.
import { useState } from 'react';
import { annualGoalProgress, goalPace, goalProgress, sortGoals, type GoalPace } from '../../core/goals';
import { savingsSplit } from '../../core/profile';
import { summarize } from '../../core/stats';
import { toISODate } from '../../core/dates';
import type { SavingsGoal } from '../../core/types';
import type { LiveState } from '../../data';
import { COLORS } from '../../styles/palette';
import { Card, ScreenHeader } from '../components/Display';
import { Icon } from '../components/Icon';
import { useI18n } from '../i18n';
import { ContributeSheet, GoalSheet, YearGoalSheet } from './GoalSheets';

export function GoalsScreen({ data, now }: { data: LiveState; now: Date }) {
  const i18n = useI18n();
  const { t } = i18n;
  const today = toISODate(now);
  const year = now.getFullYear();
  const [sheet, setSheet] = useState<{ kind: 'new' } | { kind: 'edit'; goal: SavingsGoal } | { kind: 'contribute'; goal: SavingsGoal } | { kind: 'year' } | null>(null);
  const saved = summarize(data.transactions, data.profile, { year }, now).saved;
  const yearGoal = data.profile.annualSavingsGoal;
  const goals = sortGoals(data.goals);
  const yp = annualGoalProgress(saved, yearGoal);

  return (
    <main className="screen">
      <ScreenHeader kicker={t('goals.kicker')} title={t('goals.title')} />
      <div className="stack">
        <Card className="card-primary" title={t('goals.yearTitle')} subtitle={t('goals.yearSub', { year })}>
          {yearGoal > 0 ? (
            <>
              <p className="goal-figures num">
                <span className="figure-xl">{i18n.euros(saved)}</span>
                <span className="muted">{t('goals.of', { target: i18n.euros(yearGoal) })}</span>
              </p>
              <div className="bar bar-lg" role="img" aria-label={t('goals.yearProgress', { saved: i18n.euros(saved), goal: i18n.euros(yearGoal) })}>
                <i style={{ width: `${yp.progress * 100}%`, background: yp.reached ? COLORS.sage : COLORS.brand }} />
              </div>
              <div className="goal-meta num">
                <b>{i18n.percent(yp.progress)}</b>
                <span>{yp.reached ? t('goals.reached') : t('goals.remaining', { amount: i18n.euros(yp.remaining) })}</span>
              </div>
            </>
          ) : (
            <p className="muted">{t('goals.yearNone')}</p>
          )}
          <button className="btn btn-block" style={{ marginTop: 16 }} onClick={() => setSheet({ kind: 'year' })}>
            <Icon name="pencil" size={17} /> {t('goals.yearEdit')}
          </button>
        </Card>

        {data.profile.savingsBalance !== null && <SavingsCard balance={data.profile.savingsBalance} date={data.profile.savingsBalanceDate} inGoals={data.goals.reduce((s, g) => s + g.saved, 0)} />}

        <div className="section-row">
          <h2 className="section-title">{t('goals.listTitle')}</h2>
          <button className="btn btn-brand btn-small" onClick={() => setSheet({ kind: 'new' })}>
            <Icon name="target" size={17} /> {t('goals.new')}
          </button>
        </div>

        {goals.length === 0 && (
          <Card>
            <p className="empty">{t('goals.empty')}</p>
          </Card>
        )}
        {goals.map((g) => {
          const p = goalProgress(g, today);
          const pace = goalPace(g, today);
          return (
            <Card key={g.id} className="goal card-primary">
              <div className="goal-head">
                <span className="goal-icon">
                  <Icon name={g.icon} size={22} />
                </span>
                <span className="goal-title">
                  <b>{g.name}</b>
                  <span className={p.overdue ? 'neg' : 'muted'}>{g.targetDate ? (p.overdue ? t('goals.overdue') : t('goals.by', { date: i18n.fullDate(g.targetDate) })) : t('goals.noDate')}</span>
                </span>
                <button className="icon-btn icon-btn-sm" aria-label={t('goals.edit')} onClick={() => setSheet({ kind: 'edit', goal: g })}>
                  <Icon name="pencil" size={17} />
                </button>
              </div>
              <p className="goal-figures num">
                <span className="figure-xl">{i18n.euros(g.saved)}</span>
                <span className="muted">{t('goals.of', { target: i18n.euros(g.target) })}</span>
              </p>
              <div className="bar bar-lg" role="img" aria-label={i18n.percent(p.progress)}>
                <i style={{ width: `${p.progress * 100}%`, background: p.reached ? COLORS.sage : COLORS.brand }} />
              </div>
              <div className="goal-meta num">
                <b>{i18n.percent(p.progress)}</b>
                {!p.reached && <span>{t('goals.remaining', { amount: i18n.euros(p.remaining) })}</span>}
              </div>
              {pace && <PaceRow pace={pace} />}
              {p.perMonth !== null && !p.overdue && <p className="goal-hint num">{t('goals.perMonth', { amount: i18n.euros(p.perMonth) })}</p>}
              <button className="btn btn-block" style={{ marginTop: 14 }} onClick={() => setSheet({ kind: 'contribute', goal: g })}>
                <Icon name="plus" size={17} /> {t('goals.add')}
              </button>
            </Card>
          );
        })}
        <p className="note">{t('goals.note')}</p>
      </div>

      {sheet?.kind === 'new' && <GoalSheet onClose={() => setSheet(null)} />}
      {sheet?.kind === 'edit' && <GoalSheet goal={sheet.goal} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'contribute' && <ContributeSheet goal={sheet.goal} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'year' && <YearGoalSheet current={yearGoal} onClose={() => setSheet(null)} />}
    </main>
  );
}

/** Estado del objetivo con icono y texto (no solo color) y, si procede, lo esperado a hoy. */
function PaceRow({ pace }: { pace: GoalPace }) {
  const i18n = useI18n();
  const { t } = i18n;
  const v = {
    conseguido: { icon: 'circle-check', cls: 'pos', label: t('goals.pace.reached') },
    'en-linea': { icon: 'circle-check', cls: 'ok', label: t('goals.pace.onTrack') },
    retrasado: { icon: 'clock', cls: 'neg', label: t('goals.pace.behind') },
  } as const;
  const x = v[pace.status];
  return (
    <div className="pace-row">
      <span className={`pace ${x.cls}`}>
        <Icon name={x.icon} size={15} strokeWidth={2} /> {x.label}
      </span>
      {pace.status !== 'conseguido' && pace.expected !== null && pace.expected < 1 && <span className="muted num">{t('goals.expected', { pct: i18n.percent(pace.expected) })}</span>}
    </div>
  );
}

/** Ahorro total indicado en Perfil y qué parte está en los objetivos. Solo se ve si se ha indicado. */
function SavingsCard({ balance, date, inGoals }: { balance: number; date: string | null; inGoals: number }) {
  const i18n = useI18n();
  const { t } = i18n;
  const s = savingsSplit(balance, inGoals);
  return (
    <Card className="savings-card" title={t('goals.savingsTitle')} subtitle={date ? t('goals.savingsNote', { date: i18n.fullDate(date) }) : undefined}>
      <p className="figure-xl num">{i18n.euros(balance)}</p>
      <div className="summary-stats num">
        <div>
          <span className="label"><i className="dot" style={{ background: COLORS.brand }} />{t('goals.savingsInGoals')}</span>
          <p className="figure">{i18n.euros(s.inGoals)}</p>
        </div>
        <div>
          <span className="label"><i className="dot" style={{ background: COLORS.blue }} />{t('goals.savingsFree')}</span>
          <p className="figure">{i18n.euros(s.free)}</p>
        </div>
      </div>
      {s.overAssigned && (
        <p className="plan-foot neg" style={{ marginTop: 12 }}>
          <Icon name="circle-alert" size={16} /> {t('goals.savingsOver')}
        </p>
      )}
    </Card>
  );
}
