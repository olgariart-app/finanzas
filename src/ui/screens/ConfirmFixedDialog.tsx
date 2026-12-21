// Confirmar un mes de un fijo: fecha real (la prevista por defecto, nunca futura) e importe
// (el previsto por defecto). También «No se ha producido este mes» para quitarlo de pendientes.
import { useState } from 'react';
import { parseAmount } from '../../core/money';
import { suggestedDate, type Occurrence } from '../../core/monthPlan';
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

  const confirm = async () => {
    const r = await confirmRecurring(o.rule.id, o.month, { date, amount: parseAmount(amount) });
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
      <label className="field-label" htmlFor="confirm-amount">{t('confirm.amount')}</label>
      <input className="field num" id="confirm-amount" inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <label className="field-label" htmlFor="confirm-date">{t('confirm.date')}</label>
      <input className="field" id="confirm-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />
      {error && <p className="error">{t(error)}</p>}
      <button className="btn btn-primary btn-block" style={{ marginTop: 16 }} onClick={() => void confirm()}>
        {t(income ? 'upcoming.received' : 'upcoming.paid')}
      </button>
      <button className="btn btn-block btn-quiet" style={{ marginTop: 8 }} onClick={() => void skip()}>
        {t('confirm.skip')}
      </button>
    </Dialog>
  );
}
