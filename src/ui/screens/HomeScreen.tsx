// Pantalla de inicio: resumen del mes con lo libre hasta fin de mes, próximos pagos fijos y
// últimos movimientos (con acceso a buscar en todos). Añadir se hace con el botón +.
import { useState } from 'react';
import { toISODate } from '../../core/dates';
import { periodRange } from '../../core/dates';
import { currentPeriod, homeOccurrences, isDue, monthPlan, type Occurrence } from '../../core/monthPlan';
import { GOAL_CONTRIBUTION } from '../../core/categories';
import { summarize, sortRecentFirst } from '../../core/stats';
import type { Transaction } from '../../core/types';
import type { LiveState } from '../../data';
import { deleteSampleTransactions, setMeta, undoLastChange } from '../../data';
import { COLORS } from '../../styles/palette';
import { Avatar, BrandMark } from '../components/Brand';
import { Card } from '../components/Display';
import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { ConfirmFixedDialog } from './ConfirmFixedDialog';
import { YearGoalSheet } from './GoalSheets';
import { FixedPage, OccurrenceRow } from './FixedPage';
import { ConfirmSheet } from '../components/Sheet';
import { TransactionList } from '../components/TransactionList';
import { useToast } from '../components/Feedback';
import { useI18n } from '../i18n';

type Props = { data: LiveState; now: Date; onSelect: (t: Transaction) => void; onProfile: () => void; onSearch: () => void; onAddFixed: () => void };

/** Movimientos del mes que se ven en Inicio (el resto, en la búsqueda). */
const RECENT = 10;

export function HomeScreen({ data, now, onSelect, onProfile, onSearch, onAddFixed }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const [how, setHow] = useState(false);
  const [fixedOpen, setFixedOpen] = useState(false);
  const [confirming, setConfirming] = useState<Occurrence | null>(null);
  const today = toISODate(now);
  const plan = monthPlan(data.transactions, data.recurring, data.profile, today);
  // Próximos pagos (decisión 51): todos los de este mes y, aparte, los arrastrados.
  const { carried, current } = homeOccurrences(data.recurring, data.transactions, today, data.profile.monthStartDay);
  const due = [...carried, ...current].filter(isDue);
  const period = currentPeriod(today, data.profile.monthStartDay);
  const { from: periodFrom, to: periodTo } = periodRange(period, data.profile.monthStartDay);
  // Últimos movimientos: solo los del mes en curso.
  const monthTxs = sortRecentFirst(data.transactions.filter((x) => x.date >= periodFrom && x.date < periodTo));
  const s = summarize(data.transactions, data.profile, period, now);
  // Ahorro neto = ingresos − todos los gastos, aportaciones a objetivos incluidas (decisión 37).
  const toGoals = s.byBucket[GOAL_CONTRIBUTION.categoryId] ?? 0;
  const otherSpent = s.spent + s.setAside - toGoals;
  const hasSamples = !data.sampleDismissed && data.transactions.some((x) => x.isSample);
  const name = data.profile.name.trim();

  const [yearGoalOpen, setYearGoalOpen] = useState(false);
  const clearSamples = async () => {
    await deleteSampleTransactions();
    await setMeta('sampleDismissed', true);
    toast(t('home.samplesDeleted'), { label: t('common.undo'), run: () => void undoLastChange().then(() => setMeta('sampleDismissed', false)) });
    // Al empezar de cero se ofrece, de forma opcional, fijar una meta de ahorro anual.
    if (!data.profile.annualSavingsGoal) setYearGoalOpen(true);
  };

  return (
    <main className="screen">
      <header className="welcome">
        <div className="welcome-bar">
          <span className="brand">
            <BrandMark /> {t('app.name')}
          </span>
          <button onClick={onProfile} aria-label={t('tab.profile')}>
            <Avatar name={name} src={data.profile.avatar} />
          </button>
        </div>
        <h1 className="fit-title">{name ? t('home.helloName', { name }) : t('home.hello')}</h1>
        <p>{t('home.subtitle')}</p>
      </header>

      {hasSamples && (
        <div className="notice">
          <i className="dot" />
          <span>{t('home.sampleNotice')}</span>
          <button onClick={() => setConfirm(true)}>{t('home.startFresh')}</button>
        </div>
      )}

      <div className="stack">
        <Card className="summary">
          <span className="label">{t('home.net', { month: i18n.capitalize(i18n.monthName(period.month)) })}</span>
          <p className={`figure-xl num ${s.saved < 0 ? 'neg' : ''}`}>{i18n.euros(s.saved)}</p>
          <div className="bar" role="img" aria-label={t('home.usedAria', { pct: i18n.percent(s.incomeUsed) })}>
            <i style={{ width: `${s.incomeUsed * 100}%`, background: COLORS.brand }} />
          </div>
          <div className="summary-stats num">
            <div>
              <span className="label"><i className="dot" style={{ background: COLORS.sage }} />{t('kpi.income')}</span>
              <p className="figure">{i18n.euros(s.income)}</p>
            </div>
            <div>
              <span className="label"><i className="dot" style={{ background: COLORS.terracotta }} />{t('kpi.spent')}</span>
              <p className="figure">{i18n.euros(otherSpent)}</p>
            </div>
            <div>
              <span className="label"><i className="dot" style={{ background: i18n.categoryColor(GOAL_CONTRIBUTION.categoryId) }} />{t('kpi.toGoals')}</span>
              <p className="figure">{i18n.euros(toGoals)}</p>
            </div>
          </div>

          <div className="plan">
            <div className="plan-head">
              <span className="label">{t('plan.title')}</span>
              <button className="info-btn" aria-label={t('plan.how')} onClick={() => setHow(true)}>
                <Icon name="info" size={18} />
              </button>
            </div>
            {plan.status === 'sin-datos' ? (
              <p className="plan-note">{t('plan.noData')}</p>
            ) : (
              <>
                <dl className="plan-rows num">
                  {plan.expectedIncome > 0 && (
                    <div>
                      <dt>{t('plan.expectedIncome')}</dt>
                      <dd className="pos">+{i18n.euros(plan.expectedIncome)}</dd>
                    </div>
                  )}
                  <div>
                    <dt>{t('plan.pendingFixed')}</dt>
                    <dd className={plan.pendingFixed ? 'neg' : ''}>{plan.pendingFixed ? `−${i18n.euros(plan.pendingFixed)}` : i18n.euros(0)}</dd>
                  </div>
                  {plan.overdueFixed > 0 && (
                    <div>
                      <dt>{t('plan.overdueFixed')}</dt>
                      <dd className="neg">−{i18n.euros(plan.overdueFixed)}</dd>
                    </div>
                  )}
                  <div className="plan-total">
                    <dt>{t('plan.free')}</dt>
                    <dd className={plan.margin < 0 ? 'neg' : 'pos'}>{i18n.euros(plan.margin)}</dd>
                  </div>
                </dl>
                {plan.overdueIncome > 0 && <p className="plan-owed num">{t('plan.overdueIncome', { amount: i18n.euros(plan.overdueIncome) })}</p>}
                {plan.status === 'justo' ? (
                  <p className="plan-foot neg">
                    <Icon name="circle-alert" size={16} /> {t('plan.short')}
                  </p>
                ) : (
                  <p className="plan-foot num">
                    {plan.perDay !== null && <>{t('plan.perDay', { amount: i18n.euros(plan.perDay) })} · </>}
                    {i18n.count('plan.days', plan.daysLeft)}
                  </p>
                )}
              </>
            )}
          </div>
        </Card>

        <Card className="upcoming">
          <div className="card-head-row">
            <h2 className="card-title">{t('upcoming.title')}</h2>
            <button className="link-btn" onClick={() => setFixedOpen(true)}>
              {t('upcoming.all')} <Icon name="chevron-right" size={16} />
            </button>
          </div>
          {due.length > 0 && (
            <button className="pending-chip" onClick={() => setFixedOpen(true)}>
              <i className="pending-dot" aria-hidden="true" />
              {i18n.count('upcoming.pending', due.length)}
              <Icon name="chevron-right" size={15} />
            </button>
          )}
          {carried.length + current.length ? (
            <>
              {carried.length > 0 && (
                <div className="upcoming-group is-carried">
                  <h3 className="upcoming-group-title">{t('upcoming.carriedTitle')}</h3>
                  <div className="upcoming-list">
                    {carried.map((o) => (
                      <OccurrenceRow key={`${o.rule.id}:${o.month}`} o={o} today={today} onConfirm={setConfirming} />
                    ))}
                  </div>
                </div>
              )}
              {current.length > 0 && (
                <div className="upcoming-group">
                  {carried.length > 0 && <h3 className="upcoming-group-title">{t('upcoming.thisMonthTitle')}</h3>}
                  <div className="upcoming-list">
                    {current.map((o) => (
                      <OccurrenceRow key={`${o.rule.id}:${o.month}`} o={o} today={today} onConfirm={setConfirming} />
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : data.recurring.length ? (
            <p className="empty">{t('upcoming.allDone')}</p>
          ) : (
            <div className="empty-state">
              <p className="empty">{t('upcoming.empty')}</p>
              <button className="btn btn-small" onClick={onAddFixed}>
                <Icon name="plus" size={16} /> {t('upcoming.addFirst')}
              </button>
            </div>
          )}
        </Card>

        <div className="section-row">
          <h2 className="section-title">{t('home.recent')}</h2>
          <button className="btn btn-small" onClick={onSearch}>
            <Icon name="search" size={16} /> {t('search.open')}
          </button>
        </div>
        <Card>
          {due.length > 0 && (
            <div className="recent-pending">
              <p className="recent-pending-title">
                <i className="pending-dot" aria-hidden="true" /> {i18n.count('upcoming.pending', due.length)}
              </p>
              <div className="upcoming-list">
                {due.slice(0, 4).map((o) => (
                  <OccurrenceRow key={`${o.rule.id}:${o.month}`} o={o} today={today} onConfirm={setConfirming} />
                ))}
              </div>
              {due.length > 4 && (
                <button className="link-btn" onClick={() => setFixedOpen(true)}>
                  {t('upcoming.all')} <Icon name="chevron-right" size={16} />
                </button>
              )}
            </div>
          )}
          <TransactionList items={monthTxs.slice(0, RECENT)} onSelect={onSelect} empty={due.length ? '' : t('home.emptyMonth')} />
          {monthTxs.length > RECENT && (
            <button className="link-btn recent-more" onClick={onSearch}>
              {t('home.recentMore', { n: monthTxs.length })} <Icon name="chevron-right" size={16} />
            </button>
          )}
        </Card>
      </div>

      {how && (
        <Dialog title={t('plan.how')} onClose={() => setHow(false)}>
          <div className="how">
            <p>{i18n.rich('plan.how1')}</p>
            <p>{i18n.rich('plan.how2')}</p>
            <p>{i18n.rich('plan.how3')}</p>
            <p className="how-sum num">
              {i18n.euros(plan.balance, true)} + {i18n.euros(plan.expectedIncome, true)} − {i18n.euros(plan.pendingFixed, true)} = <b>{i18n.euros(plan.margin, true)}</b>
            </p>
            <p className="muted">{t('plan.how4')}</p>
          </div>
        </Dialog>
      )}
      {confirming && <ConfirmFixedDialog occurrence={confirming} onClose={() => setConfirming(null)} />}
      {fixedOpen && <FixedPage data={data} now={now} onClose={() => setFixedOpen(false)} onAdd={onAddFixed} />}
      {yearGoalOpen && <YearGoalSheet current={0} onboarding onClose={() => setYearGoalOpen(false)} />}
      {confirm && (
        <ConfirmSheet
          title={t('home.confirmTitle')}
          text={t('home.confirmText')}
          confirmLabel={t('home.confirmButton')}
          onConfirm={() => void clearSamples()}
          onClose={() => setConfirm(false)}
        />
      )}
    </main>
  );
}
