// Ingresos y gastos fijos: pendientes de confirmar, previstos y las reglas (dejar de repetir o
// reanudar). No hay formulario propio: se crean desde el botón + («Repetir cada mes»).
import { useState } from 'react';
import { toISODate } from '../../core/dates';
import { canConfirm, isDue, monthOf, upcomingOccurrences, type Occurrence } from '../../core/monthPlan';
import { configAt } from '../../core/recurring';
import type { RecurringRule } from '../../core/types';
import type { LiveState } from '../../data';
import { deleteRecurring, restoreRecurring, resumeRecurring, stopRecurring } from '../../data';
import { ConfirmSheet } from '../components/Sheet';
import { EditFixedSheet } from './EditFixedSheet';
import { Card } from '../components/Display';
import { CategoryIcon } from '../components/CategoryIcon';
import { useToast } from '../components/Feedback';
import { Icon } from '../components/Icon';
import { SubPage } from '../components/SubPage';
import { useI18n } from '../i18n';
import { ConfirmFixedDialog, useFixedName } from './ConfirmFixedDialog';

/** Una ocurrencia prevista: nombre, fecha, estado, importe y botón para confirmarla. */
export function OccurrenceRow({ o, today, onConfirm, onEdit, onDelete }: { o: Occurrence; today: string; onConfirm: (o: Occurrence) => void; onEdit?: (o: Occurrence) => void; onDelete?: (o: Occurrence) => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const nameOf = useFixedName();
  const name = nameOf(o.config);
  const income = o.rule.type === 'ingreso';
  const due = isDue(o);
  const n = o.daysUntil;
  const when = n < 0 ? '' : n === 0 ? t('upcoming.today') : n === 1 ? t('upcoming.tomorrow') : t('upcoming.inDays', { n });
  return (
    <div className={`upcoming-row${due ? ' is-due' : ''}`}>
      <CategoryIcon id={o.config.categoryId} />
      <span className="tx-text">
        <b>{name}</b>
        <span>
          {i18n.shortDate(o.date)}
          {when && ` · ${when}`}
          {due && <span className="tag tag-pending">{t('upcoming.pendingTag')}</span>}
        </span>
      </span>
      <span className="upcoming-side">
        <span className={`tx-amount num ${income ? 'pos' : 'neg'}`}>{i18n.signedEuros(o.config.amount, o.rule.type)}</span>
        {canConfirm(o, today) && (
          <button className="pay-btn" aria-label={t('upcoming.confirmAria', { name })} onClick={() => onConfirm(o)}>
            <Icon name="check" size={15} strokeWidth={2.2} />
            <span>{t(income ? 'upcoming.received' : 'upcoming.paid')}</span>
          </button>
        )}
      </span>
      {(onEdit || onDelete) && (
        <span className="occ-actions">
          {onEdit && (
            <button className="btn btn-small" onClick={() => onEdit(o)}>
              <Icon name="pencil" size={15} /> {t('fixed.edit')}
            </button>
          )}
          {onDelete && (
            <button className="btn btn-small btn-danger-quiet" onClick={() => onDelete(o)}>
              <Icon name="trash-2" size={15} /> {t('common.delete')}
            </button>
          )}
        </span>
      )}
    </div>
  );
}

type Props = { data: LiveState; now: Date; onClose: () => void; onAdd: () => void };

export function FixedPage({ data, now, onClose, onAdd }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const nameOf = useFixedName();
  const today = toISODate(now);
  const [confirming, setConfirming] = useState<Occurrence | null>(null);
  const [editing, setEditing] = useState<{ rule: RecurringRule; from: string } | null>(null);
  const [deleting, setDeleting] = useState<RecurringRule | null>(null);
  const all = upcomingOccurrences(data.recurring, data.transactions, today);
  const due = all.filter(isDue);
  const planned = all.filter((o) => !isDue(o));
  const cfgNow = (r: RecurringRule) => configAt(r, monthOf(today));
  /** Primer mes que se puede cambiar: el mes en curso (lo anterior ya pasó). */
  const firstEditable = (r: RecurringRule) => (monthOf(today) < r.startMonth ? r.startMonth : monthOf(today));
  const byDay = (a: RecurringRule, b: RecurringRule) => a.dayOfMonth - b.dayOfMonth || a.description.localeCompare(b.description);
  const active = data.recurring.filter((r) => r.active).sort(byDay);
  const stopped = data.recurring.filter((r) => !r.active).sort(byDay);

  const stop = async (r: RecurringRule) => {
    await stopRecurring(r.id);
    toast(t('fixed.stopped'), { label: t('common.undo'), run: () => void resumeRecurring(r.id) });
  };
  const resume = async (r: RecurringRule) => {
    await resumeRecurring(r.id);
    toast(t('fixed.resumed'), { label: t('common.undo'), run: () => void stopRecurring(r.id) });
  };
  const ruleRow = (r: RecurringRule) => (
    <div key={r.id} className="fixed-row">
      <CategoryIcon id={cfgNow(r).categoryId} />
      <span className="tx-text">
        <b>{nameOf(cfgNow(r))}</b>
        <span>{t('fixed.every', { day: cfgNow(r).dayOfMonth })}{(r.changes ?? []).length > 0 && ` · ${t('fixed.hasChanges', { n: (r.changes ?? []).length })}`}</span>
      </span>
      <span className={`tx-amount num ${r.type === 'ingreso' ? 'pos' : 'neg'}`}>{i18n.signedEuros(cfgNow(r).amount, r.type)}</span>
      <div className="fixed-actions">
        <button className="btn btn-small" onClick={() => setEditing({ rule: r, from: firstEditable(r) })}>
          <Icon name="pencil" size={16} /> {t('fixed.edit')}
        </button>
        <button className="btn btn-small btn-danger-quiet" onClick={() => setDeleting(r)}>
          <Icon name="trash-2" size={16} /> {t('common.delete')}
        </button>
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
  const occList = (list: Occurrence[]) => (
    <div className="upcoming-list">
      {list.map((o) => (
        <OccurrenceRow key={`${o.rule.id}:${o.month}`} o={o} today={today} onConfirm={setConfirming} onEdit={(x) => setEditing({ rule: x.rule, from: x.month })} onDelete={(x) => setDeleting(x.rule)} />
      ))}
    </div>
  );
  const remove = async (r: RecurringRule) => {
    const removed = await deleteRecurring(r.id);
    setDeleting(null);
    if (removed) toast(t('fixed.deleted', { name: nameOf(configAt(removed, monthOf(today))) }), { label: t('common.undo'), run: () => void restoreRecurring(removed) });
  };

  return (
    <SubPage title={t('fixed.pageTitle')} onClose={onClose}>
      <div className="stack">
        {!data.recurring.length && (
          <Card>
            <p className="empty">{t('upcoming.empty')}</p>
          </Card>
        )}
        {due.length > 0 && (
          <Card className="card-primary" title={t('fixed.pendingTitle')} subtitle={t('fixed.pendingSub')}>
            {occList(due)}
          </Card>
        )}
        {planned.length > 0 && <Card title={t('fixed.plannedTitle')}>{occList(planned)}</Card>}
        {active.length > 0 && (
          <Card title={t('fixed.rulesTitle')}>
            <div className="fixed-list">{active.map(ruleRow)}</div>
          </Card>
        )}
        {stopped.length > 0 && (
          <Card title={t('fixed.stoppedTitle')}>
            <div className="fixed-list">{stopped.map(ruleRow)}</div>
          </Card>
        )}
        <button className="btn btn-block" onClick={onAdd}>
          <Icon name="plus" size={17} /> {t('upcoming.addFirst')}
        </button>
        <p className="note">{t('fixed.note')}</p>
      </div>
      {confirming && <ConfirmFixedDialog occurrence={confirming} onClose={() => setConfirming(null)} />}
      {editing && <EditFixedSheet data={data} rule={editing.rule} from={editing.from} today={today} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmSheet
          title={t('fixed.deleteTitle', { name: nameOf(cfgNow(deleting)) })}
          text={t('fixed.deleteText', { n: data.transactions.filter((x) => x.recurringId === deleting.id).length })}
          confirmLabel={t('common.delete')}
          onConfirm={() => void remove(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}
    </SubPage>
  );
}
