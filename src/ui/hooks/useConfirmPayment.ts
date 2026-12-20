// «Pagado» / «Cobrado» en un fijo: lo apunta hoy una sola vez y ofrece deshacerlo.
import type { RecurringRule } from '../../core/types';
import { confirmRecurring, undoConfirmRecurring } from '../../data';
import { useToast } from '../components/Feedback';
import { useI18n } from '../i18n';

export function useFixedName() {
  const i18n = useI18n();
  return (r: Pick<RecurringRule, 'description' | 'subcategory'>) => r.description.trim() || i18n.sub(r.subcategory);
}

export function useConfirmPayment() {
  const { t } = useI18n();
  const toast = useToast();
  const nameOf = useFixedName();
  return async (rule: RecurringRule) => {
    const r = await confirmRecurring(rule.id);
    if (!r.ok) return;
    const name = nameOf(rule);
    toast(t(rule.type === 'ingreso' ? 'upcoming.receivedToast' : 'upcoming.paidToast', { name }), {
      label: t('common.undo'),
      run: () => void undoConfirmRecurring(r.transaction.id, r.previous),
    });
  };
}
