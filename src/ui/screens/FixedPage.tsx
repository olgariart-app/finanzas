// Ingresos y gastos fijos: los pendientes de confirmar (con tick) y una sola tarjeta con todos
// los fijos (nombre, importe, frecuencia y próxima fecha). «Editar» abre un panel para
// modificarlo, dejar de repetirlo desde un mes o eliminarlo. Se crean desde el botón +.
import { useState } from 'react';
import { toISODate } from '../../core/dates';
import { canConfirm, isDue, monthOf, pendingOccurrences, registeredIds, upcomingOccurrences, type Occurrence } from '../../core/monthPlan';
import { addMonths, configAt, parseMonthKey, repeatsIn } from '../../core/recurring';
import type { MonthKey, RecurringRule } from '../../core/types';
import type { LiveState } from '../../data';
import { deleteRecurring, restoreRecurring, resumeRecurring, stopRecurringFrom } from '../../data';
import { ConfirmSheet, Sheet } from '../components/Sheet';
import { EditFixedSheet } from './EditFixedSheet';
import { Card } from '../components/Display';
import { CategoryIcon } from '../components/CategoryIcon';
import { useToast } from '../components/Feedback';
import { Icon } from '../components/Icon';
import { SubPage } from '../components/SubPage';
import { useI18n } from '../i18n';
import { ConfirmFixedDialog, useFixedName, useQuickConfirm } from './ConfirmFixedDialog';

/**
 * Una previsión: nombre, fecha, importe y el tick para marcarla como pagada o cobrada. Tocar el
 * nombre abre la confirmación detallada (otra fecha, otro importe u «Omitir este mes»).
 */
export function OccurrenceRow({ o, today, onConfirm }: { o: Occurrence; today: string; onConfirm: (o: Occurrence) => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const nameOf = useFixedName();
  const quick = useQuickConfirm();
  const [busy, setBusy] = useState(false);
  const name = nameOf(o.config);
  const income = o.rule.type === 'ingreso';
  const due = isDue(o);
  // Arrastrado: de un mes anterior y aún sin confirmar (se distingue de los de este mes).
  const carried = o.month < monthOf(today);
  const n = o.daysUntil;
  const when = n < 0 ? '' : n === 0 ? t('upcoming.today') : n === 1 ? t('upcoming.tomorrow') : t('upcoming.inDays', { n });
  const tick = async () => {
    if (busy) return;
    setBusy(true);
    await quick(o);
    setBusy(false);
  };
  return (
    <div className={`upcoming-row${due ? ' is-due' : ''}${carried ? ' is-carried' : ''}`}>
      <CategoryIcon id={o.config.categoryId} />
      <button className="tx-text upcoming-open" onClick={() => onConfirm(o)} aria-label={t('upcoming.adjustAria', { name })}>
        <b>{name}</b>
        <span>
          {i18n.shortDate(o.date)}
          {when && ` · ${when}`}
          {carried ? (
            <span className="tag tag-carried">{t(income ? 'upcoming.carriedIncome' : 'upcoming.carriedExpense')}</span>
          ) : (
            due && <span className="tag tag-pending">{t('upcoming.pendingTag')}</span>
          )}
        </span>
      </button>
      <span className={`tx-amount num ${income ? 'pos' : 'neg'}`}>{i18n.signedEuros(o.config.amount, o.rule.type)}</span>
      {canConfirm(o, today) && (
        <button className="tick-btn" disabled={busy} aria-label={t(income ? 'upcoming.tickReceived' : 'upcoming.tickPaid', { name })} title={t(income ? 'upcoming.received' : 'upcoming.paid')} onClick={() => void tick()}>
          <Icon name="check" size={18} strokeWidth={2.4} />
        </button>
      )}
    </div>
  );
}

/** Próximo mes pendiente de una regla (atrasado incluido), si se sigue repitiendo. */
export function nextOccurrence(rule: RecurringRule, data: LiveState, today: string): Occurrence | null {
  const registered = registeredIds(data.transactions);
  return pendingOccurrences(rule, today, addMonths(monthOf(today), 24), registered)[0] ?? null;
}

type Props = { data: LiveState; now: Date; onClose: () => void; onAdd: () => void };

export function FixedPage({ data, now, onClose, onAdd }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const nameOf = useFixedName();
  const today = toISODate(now);
  const thisMonth = monthOf(today);
  const [confirming, setConfirming] = useState<Occurrence | null>(null);
  const [actions, setActions] = useState<RecurringRule | null>(null);
  const due = upcomingOccurrences(data.recurring, data.transactions, today).filter(isDue);
  const cfgNow = (r: RecurringRule) => configAt(r, r.startMonth > thisMonth ? r.startMonth : thisMonth);
  /** Ya no se repite: parado o con fin alcanzado (contando desde hoy o desde su inicio, si es futuro). */
  const ended = (r: RecurringRule) => !repeatsIn(r, r.startMonth > thisMonth ? r.startMonth : thisMonth);
  // Primero los que se repiten (por día), después los que ya no.
  const rules = [...data.recurring].sort((a, b) => Number(ended(a)) - Number(ended(b)) || cfgNow(a).dayOfMonth - cfgNow(b).dayOfMonth || nameOf(cfgNow(a)).localeCompare(nameOf(cfgNow(b))));

  const ruleRow = (r: RecurringRule) => {
    const cfg = cfgNow(r);
    const next = nextOccurrence(r, data, today);
    const isEnded = ended(r);
    const endLabel = r.stopFrom ? (() => { const { year, month } = parseMonthKey(addMonths(r.stopFrom, -1)); return t('fixed.until', { month: i18n.monthYear(year, month) }); })() : null;
    return (
      <div key={r.id} className={`fixed-row${isEnded ? ' is-ended' : ''}`}>
        <CategoryIcon id={cfg.categoryId} />
        <span className="tx-text">
          <b>{nameOf(cfg)}</b>
          <span>{t('fixed.monthly', { day: cfg.dayOfMonth })}</span>
          <span>
            {isEnded ? t('fixed.endedTag') : next ? t('fixed.next', { date: i18n.shortDate(next.date) }) : ''}
            {!isEnded && endLabel && ` · ${endLabel}`}
          </span>
        </span>
        <span className={`tx-amount num ${r.type === 'ingreso' ? 'pos' : 'neg'}`}>{i18n.signedEuros(cfg.amount, r.type)}</span>
        <button className="btn btn-small fixed-edit" onClick={() => setActions(r)} aria-label={t('fixed.editAria', { name: nameOf(cfg) })}>
          <Icon name="pencil" size={15} /> {t('fixed.edit')}
        </button>
      </div>
    );
  };

  return (
    <SubPage title={t('fixed.pageTitle')} onClose={onClose}>
      <div className="stack">
        {due.length > 0 && (
          <Card className="card-primary" title={t('fixed.pendingTitle')} subtitle={t('fixed.pendingSub')}>
            <div className="upcoming-list">
              {due.map((o) => (
                <OccurrenceRow key={`${o.rule.id}:${o.month}`} o={o} today={today} onConfirm={setConfirming} />
              ))}
            </div>
          </Card>
        )}
        <Card title={t('fixed.allTitle')} subtitle={data.recurring.length ? t('fixed.allSub') : undefined}>
          {rules.length ? <div className="fixed-list">{rules.map(ruleRow)}</div> : <p className="empty">{t('upcoming.empty')}</p>}
        </Card>
        <button className="btn btn-block" onClick={onAdd}>
          <Icon name="plus" size={17} /> {t('upcoming.addFirst')}
        </button>
        <p className="note">{t('fixed.note')}</p>
      </div>
      {confirming && <ConfirmFixedDialog occurrence={confirming} onClose={() => setConfirming(null)} />}
      {actions && <FixedActionsSheet data={data} rule={actions} today={today} onClose={() => setActions(null)} />}
    </SubPage>
  );
}

/** Panel «Editar»: modificar, dejar de repetir desde un mes (o volver a repetir) y eliminar. */
function FixedActionsSheet({ data, rule: initial, today, onClose }: { data: LiveState; rule: RecurringRule; today: string; onClose: () => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const nameOf = useFixedName();
  const thisMonth = monthOf(today);
  const rule = data.recurring.find((r) => r.id === initial.id) ?? initial;
  const first: MonthKey = rule.startMonth > thisMonth ? rule.startMonth : thisMonth;
  const name = nameOf(configAt(rule, first));
  const [mode, setMode] = useState<'menu' | 'edit' | 'delete'>('menu');
  const options = Array.from({ length: 13 }, (_, i) => addMonths(first, i));
  const [stopFrom, setStopFrom] = useState<MonthKey>(rule.stopFrom && options.includes(rule.stopFrom) ? rule.stopFrom : first);
  const stillRepeats = rule.active && !rule.stopFrom;
  const confirmedCount = data.transactions.filter((x) => x.recurringId === rule.id).length;

  const stop = async () => {
    const before = await stopRecurringFrom(rule.id, stopFrom);
    onClose();
    const { year, month } = parseMonthKey(stopFrom);
    if (before) toast(t('fixed.stoppedFrom', { name, month: i18n.monthYear(year, month) }), { label: t('common.undo'), run: () => void restoreRecurring(before) });
  };
  const resume = async () => {
    const before = rule;
    await resumeRecurring(rule.id);
    onClose();
    toast(t('fixed.resumed'), { label: t('common.undo'), run: () => void restoreRecurring(before) });
  };
  const remove = async () => {
    const removed = await deleteRecurring(rule.id);
    onClose();
    if (removed) toast(t('fixed.deleted', { name }), { label: t('common.undo'), run: () => void restoreRecurring(removed) });
  };

  if (mode === 'edit') return <EditFixedSheet data={data} rule={rule} from={first} today={today} onClose={onClose} />;
  if (mode === 'delete')
    return (
      <ConfirmSheet
        title={t('fixed.deleteTitle', { name })}
        text={`${t('fixed.deleteText')} ${confirmedCount ? i18n.count('fixed.deleteHint', confirmedCount) : t('fixed.deleteHintNone')}.`}
        confirmLabel={t('common.delete')}
        onConfirm={() => void remove()}
        onClose={() => setMode('menu')}
      />
    );
  return (
    <Sheet title={name} subtitle={t('fixed.actionsSub')} onClose={onClose}>
      <div className="fixed-actions-menu">
        <button className="menu-action" onClick={() => setMode('edit')}>
          <Icon name="pencil" size={18} />
          <span>
            <b>{t('fixed.modify')}</b>
            <small>{t('fixed.modifyHint')}</small>
          </span>
          <Icon name="chevron-right" size={16} />
        </button>
        <div className="menu-action menu-action-static">
          <Icon name="pause" size={18} />
          <span>
            <b>{t('fixed.stopFromTitle')}</b>
            <small>{t('fixed.stopFromHint')}</small>
            <span className="stop-row">
              <select className="field" aria-label={t('fixed.stopFromTitle')} value={stopFrom} onChange={(e) => setStopFrom(e.target.value)}>
                {options.map((k) => {
                  const { year, month } = parseMonthKey(k);
                  return <option key={k} value={k}>{i18n.monthYear(year, month)}</option>;
                })}
              </select>
              <button className="btn btn-small" onClick={() => void stop()}>{t('fixed.stopApply')}</button>
            </span>
          </span>
        </div>
        {!stillRepeats && (
          <button className="menu-action" onClick={() => void resume()}>
            <Icon name="repeat" size={18} />
            <span>
              <b>{t('fixed.resume')}</b>
              <small>{t('fixed.resumeHint')}</small>
            </span>
          </button>
        )}
        <button className="menu-action menu-action-danger" onClick={() => setMode('delete')}>
          <Icon name="trash-2" size={18} />
          <span>
            <b>{t('common.delete')}</b>
            <small>{confirmedCount ? i18n.count('fixed.deleteHint', confirmedCount) : t('fixed.deleteHintNone')}</small>
          </span>
        </button>
      </div>
    </Sheet>
  );
}
