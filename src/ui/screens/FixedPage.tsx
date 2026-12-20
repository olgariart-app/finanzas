// Lista completa de ingresos y gastos fijos: próxima fecha, «Pagado» para apuntarlo ya y
// dejar de repetir o reanudar. No hay formulario propio: se crean desde el botón + (opción
// «Repetir cada mes») y cada mes se edita como un movimiento normal.
import { toISODate } from '../../core/dates';
import { firstPendingMonth } from '../../core/monthPlan';
import { monthKeyOf, occurrenceDate } from '../../core/recurring';
import type { RecurringRule } from '../../core/types';
import type { LiveState } from '../../data';
import { resumeRecurring, stopRecurring } from '../../data';
import { Card } from '../components/Display';
import { CategoryIcon } from '../components/CategoryIcon';
import { useToast } from '../components/Feedback';
import { Icon } from '../components/Icon';
import { SubPage } from '../components/SubPage';
import { useConfirmPayment, useFixedName } from '../hooks/useConfirmPayment';
import { useI18n } from '../i18n';

type Props = { data: LiveState; now: Date; onClose: () => void; onAdd: () => void };

export function FixedPage({ data, now, onClose, onAdd }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const confirm = useConfirmPayment();
  const nameOf = useFixedName();
  const today = toISODate(now);
  const current = monthKeyOf(now.getFullYear(), now.getMonth());
  const byDate = (a: RecurringRule, b: RecurringRule) => occurrenceDate(a, firstPendingMonth(a)).localeCompare(occurrenceDate(b, firstPendingMonth(b)));
  const active = data.recurring.filter((r) => r.active).sort(byDate);
  const stopped = data.recurring.filter((r) => !r.active);

  const stop = async (r: RecurringRule) => {
    await stopRecurring(r.id);
    toast(t('fixed.stopped'), { label: t('common.undo'), run: () => void resumeRecurring(r.id) });
  };
  const resume = async (r: RecurringRule) => {
    await resumeRecurring(r.id);
    toast(t('fixed.resumed'), { label: t('common.undo'), run: () => void stopRecurring(r.id) });
  };

  const row = (r: RecurringRule) => {
    const k = firstPendingMonth(r);
    const next = occurrenceDate(r, k);
    const canPay = r.active && k === current && next >= today;
    const name = nameOf(r);
    return (
      <div key={r.id} className="fixed-row">
        <CategoryIcon id={r.categoryId} />
        <span className="tx-text">
          <b>{name}</b>
          <span>
            {t('fixed.every', { day: r.dayOfMonth })}
            {r.active && (
              <>
                {' · '}
                {k > current ? t('fixed.done') : t('fixed.next', { date: i18n.shortDate(next) })}
              </>
            )}
          </span>
        </span>
        <span className={`tx-amount num ${r.type === 'ingreso' ? 'pos' : ''}`}>{i18n.signedEuros(r.amount, r.type)}</span>
        <div className="fixed-actions">
          {canPay && (
            <button className="btn btn-small btn-brand" aria-label={t(r.type === 'ingreso' ? 'upcoming.receivedAria' : 'upcoming.paidAria', { name })} onClick={() => void confirm(r)}>
              <Icon name="check" size={16} /> {t(r.type === 'ingreso' ? 'upcoming.received' : 'upcoming.paid')}
            </button>
          )}
          {r.active ? (
            <button className="btn btn-small" onClick={() => void stop(r)}>
              <Icon name="pause" size={16} /> {t('fixed.stop')}
            </button>
          ) : (
            <button className="btn btn-small" onClick={() => void resume(r)}>
              <Icon name="repeat" size={16} /> {t('fixed.resume')}
            </button>
          )}
        </div>
      </div>
    );
  };

  const expenses = active.filter((r) => r.type === 'gasto');
  const incomes = active.filter((r) => r.type === 'ingreso');
  return (
    <SubPage title={t('fixed.pageTitle')} onClose={onClose}>
      <div className="stack">
        {!data.recurring.length && (
          <Card>
            <p className="empty">{t('upcoming.empty')}</p>
            <button className="btn btn-brand btn-block" onClick={onAdd}>
              <Icon name="plus" size={17} /> {t('upcoming.addFirst')}
            </button>
          </Card>
        )}
        {expenses.length > 0 && <Card title={t('fixed.expenses')}><div className="fixed-list">{expenses.map(row)}</div></Card>}
        {incomes.length > 0 && <Card title={t('fixed.incomes')}><div className="fixed-list">{incomes.map(row)}</div></Card>}
        {stopped.length > 0 && <Card title={t('fixed.stoppedTitle')}><div className="fixed-list">{stopped.map(row)}</div></Card>}
        {data.recurring.length > 0 && (
          <button className="btn btn-block" onClick={onAdd}>
            <Icon name="plus" size={17} /> {t('upcoming.addFirst')}
          </button>
        )}
        <p className="note">{t('fixed.note')}</p>
      </div>
    </SubPage>
  );
}
