// Confirmar un mes de un fijo: fecha real (la prevista por defecto, nunca futura) e importe
// (el previsto por defecto). También «No se ha producido este mes» para quitarlo de pendientes.
import { MoneyInput } from '../components/Controls';
import { useState } from 'react';
import { parseAmount } from '../../core/money';
import { monthOf, suggestedDate, type Occurrence } from '../../core/monthPlan';
import { parseMonthKey } from '../../core/recurring';
import { toISODate } from '../../core/dates';
import type { MessageKey } from '../../i18n';
import { confirmRecurring, skipRecurring, undoConfirmRecurring, unskipRecurring } from '../../data';
import { Dialog } from '../components/Dialog';
import { useToast } from '../components/Feedback';
import { useI18n } from '../i18n';

export function useFixedName() {
  const i18n = useI18n();
  return (r: { description: string; subcategory: string }) => r.description.trim() || i18n.sub(r.subcategory);
}

/**
 * Tick de «Próximos pagos»: confirma con la fecha prevista (o hoy, si aún no ha llegado) y el
 * importe previsto, sin más pasos. Un segundo toque mientras se guarda no hace nada y, además,
 * el id fijo de cada mes impide registrarlo dos veces en la base de datos.
 */
const inFlight = new Set<string>();
export function useQuickConfirm() {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const nameOf = useFixedName();
  return async (o: Occurrence) => {
    const key = `${o.rule.id}:${o.month}`;
    if (inFlight.has(key)) return;
    inFlight.add(key);
    try {
      const today = toISODate(new Date());
      const r = await confirmRecurring(o.rule.id, o.month, { date: suggestedDate(o, today), amount: o.config.amount });
      if (!r.ok) return;
      const name = nameOf(o.config);
      toast(t(o.rule.type === 'ingreso' ? 'upcoming.receivedToast' : 'upcoming.paidToast', { name }), { label: t('common.undo'), run: () => void undoConfirmRecurring(r.transaction.id) });
    } finally {
      inFlight.delete(key);
    }
  };
}

export function ConfirmFixedDialog({ occurrence: o, onClose }: { occurrence: Occurrence; onClose: () => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const nameOf = useFixedName();
  const today = toISODate(new Date());
  const income = o.rule.type === 'ingreso';
  const [date, setDate] = useState(suggestedDate(o, today));
  const [amount, setAmount] = useState(String(o.config.amount / 100).replace('.', i18n.decimalSeparator));
  const [error, setError] = useState<MessageKey | null>(null);
  const name = nameOf(o.config);

  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    const r = await confirmRecurring(o.rule.id, o.month, { date, amount: parseAmount(amount) });
    setBusy(false);
    if (!r.ok) return setError(`error.${r.error}` as MessageKey);
    onClose();
    toast(t(income ? 'upcoming.receivedToast' : 'upcoming.paidToast', { name }), { label: t('common.undo'), run: () => void undoConfirmRecurring(r.transaction.id) });
  };
  const skip = async () => {
    await skipRecurring(o.rule.id, o.month);
    onClose();
    toast(t('confirm.skipped', { name }), { label: t('common.undo'), run: () => void unskipRecurring(o.rule.id, o.month) });
  };

  return (
    <Dialog title={t(income ? 'confirm.titleReceived' : 'confirm.titlePaid')} onClose={onClose}>
      <p className="dialog-sub">
        <b>{name}</b> · {t('confirm.sub', { date: i18n.fullDate(o.date) })}
      </p>
      {o.month < monthOf(today) && (
        <p className="note confirm-late">{t('confirm.lateNote', { month: (() => { const { year, month } = parseMonthKey(o.month); return i18n.monthYear(year, month); })() })}</p>
      )}
      <label className="field-label" htmlFor="confirm-amount">{t('confirm.amount')}</label>
      <MoneyInput className="field num" id="confirm-amount" value={amount} onChange={setAmount} />
      <label className="field-label" htmlFor="confirm-date">{t('confirm.date')}</label>
      <input className="field" id="confirm-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />
      {error && <p className="error">{t(error)}</p>}
      <button className="btn btn-primary btn-block" style={{ marginTop: 16 }} disabled={busy} onClick={() => void confirm()}>
        {t(income ? 'upcoming.received' : 'upcoming.paid')}
      </button>
      <button className="btn btn-block btn-quiet" style={{ marginTop: 8 }} onClick={() => void skip()}>
        {t('confirm.skip')}
      </button>
    </Dialog>
  );
}
