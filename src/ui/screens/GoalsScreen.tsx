// Objetivos: meta anual, ahorros (iniciales, desde el inicio y total) y objetivos de ahorro.
// Lo ahorrado en cada objetivo = lo que ya tenía + sus aportaciones − sus retiradas (movimientos).
import { useState } from 'react';
import { annualGoalProgress, goalMovements, goalPace, goalProgress, sortGoals, withContributions, type GoalPace } from '../../core/goals';
import { savingsSummary, type SavingsSummary } from '../../core/savings';
import { summarize } from '../../core/stats';
import { toISODate } from '../../core/dates';
import type { SavingsGoal, Transaction } from '../../core/types';
import type { LiveState } from '../../data';
import { COLORS } from '../../styles/palette';
import { Card, ScreenHeader } from '../components/Display';
import { Icon } from '../components/Icon';
import { SubPage } from '../components/SubPage';
import { TransactionList } from '../components/TransactionList';
import { useI18n } from '../i18n';
import { ContributeSheet, GoalSheet, YearGoalSheet } from './GoalSheets';

export function GoalsScreen({ data, now, onSelect, onProfile }: { data: LiveState; now: Date; onSelect: (t: Transaction) => void; onProfile: () => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const today = toISODate(now);
  const year = now.getFullYear();
  const [sheet, setSheet] = useState<{ kind: 'new' } | { kind: 'edit'; goal: SavingsGoal } | { kind: 'contribute'; goal: SavingsGoal; saved: number } | { kind: 'year' } | null>(null);
  const saved = summarize(data.transactions, data.profile, { year }, now).saved;
  const yearGoal = data.profile.annualSavingsGoal;
  // Para mostrar: con sus aportaciones. Para editar se usa el guardado (data.goals).
  const goals = sortGoals(withContributions(data.goals, data.transactions));
  const stored = (id: string) => data.goals.find((g) => g.id === id)!;
  const [history, setHistory] = useState<SavingsGoal | null>(null);
  const sav = savingsSummary(data.profile, data.transactions, data.goals);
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

        {(sav.initial !== null || sav.sinceStart !== 0) && <SavingsCard s={sav} onProfile={onProfile} />}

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
                <button className="icon-btn icon-btn-sm" aria-label={t('goals.edit')} onClick={() => setSheet({ kind: 'edit', goal: stored(g.id) })}>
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
              <div className="btn-row" style={{ marginTop: 14 }}>
                <button className="btn" onClick={() => setHistory(g)}>
                  <Icon name="sheet" size={17} /> {t('goals.history')}
                </button>
                <button className="btn" onClick={() => setSheet({ kind: 'contribute', goal: g, saved: g.saved })}>
                  <Icon name="plus" size={17} /> {t('goals.contribute')}
                </button>
              </div>
            </Card>
          );
        })}
        <p className="note">{t('goals.note')}</p>
      </div>

      {sheet?.kind === 'new' && <GoalSheet onClose={() => setSheet(null)} />}
      {sheet?.kind === 'edit' && <GoalSheet goal={sheet.goal} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'contribute' && <ContributeSheet goal={sheet.goal} saved={sheet.saved} onClose={() => setSheet(null)} />}
      {history && (
        <SubPage title={t('goals.historyTitle', { name: history.name })} onClose={() => setHistory(null)}>
          <div className="stack">
            <Card>
              <TransactionList items={goalMovements(history.id, data.transactions)} onSelect={onSelect} empty={t('goals.historyEmpty')} />
              {(data.goals.find((g) => g.id === history.id)?.saved ?? 0) > 0 && (
                <p className="card-sub num" style={{ marginTop: 12 }}>{t('goals.historyBase', { amount: i18n.euros(data.goals.find((g) => g.id === history.id)!.saved) })}</p>
              )}
            </Card>
            <p className="note">{t('goals.historyNote')}</p>
          </div>
        </SubPage>
      )}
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

/**
 * Ahorros: iniciales (Perfil) + ahorrado desde el inicio (movimientos de Ahorro e Inversión)
 * = total. Debajo, qué parte del total está en los objetivos y cuánto queda sin asignar.
 */
function SavingsCard({ s, onProfile }: { s: SavingsSummary; onProfile: () => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  return (
    <Card className="savings-card" title={t('goals.savingsTitle')} subtitle={t('savings.sub')}>
      <dl className="savings-sum num">
        <div>
          <dt>{t('savings.initial')}</dt>
          <dd>{s.initial !== null ? i18n.euros(s.initial) : <button className="link-btn" onClick={onProfile}>{t('savings.notSet')}</button>}</dd>
        </div>
        <div>
          <dt>{t('savings.since')}</dt>
          <dd>{s.sinceStart >= 0 ? `+${i18n.euros(s.sinceStart)}` : i18n.euros(s.sinceStart)}</dd>
        </div>
        <div className="savings-total">
          <dt>{t('savings.total')}</dt>
          <dd>{i18n.euros(s.total)}</dd>
        </div>
      </dl>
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
      {s.initial === null && <p className="card-sub" style={{ marginTop: 12 }}>{t('savings.setInProfile')}</p>}
      {s.overAssigned && (
        <p className="plan-foot neg" style={{ marginTop: 12 }}>
          <Icon name="circle-alert" size={16} /> {t('goals.savingsOver')}
        </p>
      )}
    </Card>
  );
}
