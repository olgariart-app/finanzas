// Editar o borrar un movimiento (con «Deshacer» al borrar). Los fijos se pueden dejar de repetir.
import { useState } from 'react';
import { BUCKETS, INCOME_CATEGORY, subcategoriesOf } from '../../core/categories';
import { parseAmount } from '../../core/money';
import type { CategoryId, Profile, Transaction } from '../../core/types';
import type { MessageKey } from '../../i18n';
import { deleteTransaction, restoreTransaction, resumeRecurring, stopRecurring, updateTransaction } from '../../data';
import { Sheet } from '../components/Sheet';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Feedback';
import { useI18n } from '../i18n';

const toInput = (cents: number, sep: ',' | '.') => String(cents / 100).replace('.', sep);

export function EditTransactionSheet({ transaction: tx, profile, onClose }: { transaction: Transaction; profile: Profile; onClose: () => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const [amount, setAmount] = useState(toInput(tx.amount, i18n.decimalSeparator));
  const [cat, setCat] = useState(`${tx.categoryId}|${tx.subcategory}`);
  const [description, setDescription] = useState(tx.description);
  const [date, setDate] = useState(tx.date);
  const [error, setError] = useState<MessageKey | null>(null);
  const groups = (tx.type === 'ingreso' ? [INCOME_CATEGORY] : BUCKETS).map((g) => {
    const subs = subcategoriesOf(g.id, profile.customSubcategories);
    // La subcategoría que ya tiene el movimiento siempre aparece, aunque se haya quitado.
    return { id: g.id, subcategories: g.id === tx.categoryId && !subs.includes(tx.subcategory) ? [...subs, tx.subcategory] : subs };
  });

  const save = async () => {
    const [categoryId, subcategory] = cat.split('|') as [CategoryId, string];
    const r = await updateTransaction(tx.id, { type: tx.type, categoryId, subcategory, amount: parseAmount(amount), date, description });
    if (!r.ok) return setError(`error.${Object.values(r.errors)[0] ?? 'generic'}` as MessageKey);
    onClose();
    toast(t('common.saved'));
  };
  const remove = async () => {
    const removed = await deleteTransaction(tx.id);
    onClose();
    if (removed) toast(t('edit.deleted'), { label: t('common.undo'), run: () => void restoreTransaction(removed) });
  };
  const stop = async () => {
    if (!tx.recurringId) return;
    const id = tx.recurringId;
    await stopRecurring(id);
    onClose();
    toast(t('fixed.stopped'), { label: t('common.undo'), run: () => void resumeRecurring(id) });
  };

  return (
    <Sheet title={t('edit.title')} subtitle={tx.recurringId ? t('edit.fixedNote') : undefined} onClose={onClose}>
      <label className="field-label" htmlFor="edit-amount">{t('edit.amount')}</label>
      <input className="field num" id="edit-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <label className="field-label" htmlFor="edit-category">{t('edit.category')}</label>
      <select className="field" id="edit-category" value={cat} onChange={(e) => setCat(e.target.value)}>
        {groups.map((g) => (
          <optgroup key={g.id} label={i18n.category(g.id)}>
            {g.subcategories.map((s) => (
              <option key={s} value={`${g.id}|${s}`}>{i18n.sub(s)}</option>
            ))}
          </optgroup>
        ))}
      </select>
      <label className="field-label" htmlFor="edit-description">{t('edit.description')}</label>
      <input className="field" id="edit-description" maxLength={60} value={description} onChange={(e) => setDescription(e.target.value)} />
      <label className="field-label" htmlFor="edit-date">{t('edit.date')}</label>
      <input className="field" id="edit-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      {error && <p className="error">{t(error)}</p>}
      {tx.recurringId && (
        <button className="btn btn-block" style={{ marginTop: 16 }} onClick={() => void stop()}>
          <Icon name="pause" size={18} /> {t('edit.stopRepeating')}
        </button>
      )}
      <div className="sheet-actions">
        <button className="btn btn-danger" onClick={() => void remove()}>
          <Icon name="trash-2" size={18} /> {t('common.delete')}
        </button>
        <button className="btn btn-primary" onClick={() => void save()}>{t('common.save')}</button>
      </div>
    </Sheet>
  );
}
