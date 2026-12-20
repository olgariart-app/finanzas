// Pantalla de inicio: resumen del mes con lo libre hasta fin de mes, próximos pagos fijos y
// últimos movimientos (con acceso a buscar en todos). Añadir se hace con el botón +.
import { useState } from 'react';
import { toISODate } from '../../core/dates';
import { canConfirm, monthPlan, upcomingOccurrences } from '../../core/monthPlan';
import { summarize, sortRecentFirst } from '../../core/stats';
import type { Transaction } from '../../core/types';
import type { LiveState } from '../../data';
import { deleteSampleTransactions, setMeta, undoLastChange } from '../../data';
import { COLORS } from '../../styles/palette';
import { Avatar, BrandMark } from '../components/Brand';
import { Card } from '../components/Display';
import { CategoryIcon } from '../components/CategoryIcon';
import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { useConfirmPayment, useFixedName } from '../hooks/useConfirmPayment';
import { FixedPage } from './FixedPage';
import { ConfirmSheet } from '../components/Sheet';
import { TransactionList } from '../components/TransactionList';
import { useToast } from '../components/Feedback';
import { useI18n } from '../i18n';

type Props = { data: LiveState; now: Date; onSelect: (t: Transaction) => void; onProfile: () => void; onSearch: () => void; onAddFixed: () => void };

export function HomeScreen({ data, now, onSelect, onProfile, onSearch, onAddFixed }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const [how, setHow] = useState(false);
  const [fixedOpen, setFixedOpen] = useState(false);
  const pay = useConfirmPayment();
  const nameOf = useFixedName();
  const today = toISODate(now);
  const plan = monthPlan(data.transactions, data.recurring, data.profile, today);
  const upcoming = upcomingOccurrences(data.recurring, data.transactions, today).slice(0, 3);
  const whenLabel = (n: number) => (n <= 0 ? t('upcoming.today') : n === 1 ? t('upcoming.tomorrow') : t('upcoming.inDays', { n }));
  const s = summarize(data.transactions, data.profile, { year: now.getFullYear(), month: now.getMonth() }, now);
  const hasSamples = !data.sampleDismissed && data.transactions.some((x) => x.isSample);
  const name = data.profile.name.trim();

  const clearSamples = async () => {
    await deleteSampleTransactions();
    await setMeta('sampleDismissed', true);
    toast(t('home.samplesDeleted'), { label: t('common.undo'), run: () => void undoLastChange().then(() => setMeta('sampleDismissed', false)) });
  };

  return (
    <main className="screen">
      <header className="welcome">
        <div className="welcome-bar">
          <span className="brand">
            <BrandMark /> {t('app.name')}
          </span>
          <button onClick={onProfile} aria-label={t('tab.profile')}>
            <Avatar name={name} />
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
          <span className="label">{t('home.left', { month: i18n.capitalize(i18n.monthName(now.getMonth())) })}</span>
          <p className="figure-xl num">{i18n.euros(s.left)}</p>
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
              <p className="figure">{i18n.euros(s.spent)}</p>
            </div>
            <div>
              <span className="label"><i className="dot" style={{ background: COLORS.blue }} />{t('kpi.setAside')}</span>
              <p className="figure">{i18n.euros(s.setAside)}</p>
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
                    <dd>{plan.pendingFixed ? `−${i18n.euros(plan.pendingFixed)}` : i18n.euros(0)}</dd>
                  </div>
                  <div className="plan-total">
                    <dt>{t('plan.free')}</dt>
                    <dd className={plan.margin < 0 ? 'neg' : 'pos'}>{i18n.euros(plan.margin)}</dd>
                  </div>
                </dl>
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
            {data.recurring.length > 0 && (
              <button className="link-btn" onClick={() => setFixedOpen(true)}>
                {t('upcoming.all')} <Icon name="chevron-right" size={16} />
              </button>
            )}
          </div>
          {upcoming.length ? (
            <div className="upcoming-list">
              {upcoming.map((o) => {
                const name = nameOf(o.rule);
                return (
                  <div key={`${o.rule.id}:${o.month}`} className="upcoming-row">
                    <CategoryIcon id={o.rule.categoryId} />
                    <span className="tx-text">
                      <b>{name}</b>
                      <span>
                        {i18n.shortDate(o.date)} · {whenLabel(o.daysUntil)}
                      </span>
                    </span>
                    <span className="upcoming-side">
                      <span className="tx-amount num">{i18n.signedEuros(o.rule.amount, 'gasto')}</span>
                      {canConfirm(o, today) && (
                        <button className="pay-btn" aria-label={t('upcoming.paidAria', { name })} onClick={() => void pay(o.rule)}>
                          <Icon name="check" size={15} strokeWidth={2.2} />
                          <span>{t('upcoming.paid')}</span>
                        </button>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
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
          <TransactionList items={sortRecentFirst(data.transactions).slice(0, 8)} onSelect={onSelect} empty={t('home.empty')} />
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
      {fixedOpen && <FixedPage data={data} now={now} onClose={() => setFixedOpen(false)} onAdd={onAddFixed} />}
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
