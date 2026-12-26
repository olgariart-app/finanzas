// Editar o borrar un movimiento (con «Deshacer» al borrar). Los fijos se pueden dejar de repetir.
import { MoneyInput } from '../components/Controls';
import { useState } from 'react';
import { isGoalMovement, subcategoriesOf } from '../../core/categories';
import { sortGoals } from '../../core/goals';
import { toISODate } from '../../core/dates';
import { parseAmount } from '../../core/money';
import type { CategoryId, Profile, SavingsGoal, Transaction } from '../../core/types';
import type { MessageKey } from '../../i18n';
import { deleteConfirmedRecurring, deleteTransaction, restoreTransaction, resumeRecurring, stopRecurring, unconfirmRecurring, unskipRecurring, updateTransaction } from '../../data';
import { Sheet } from '../components/Sheet';
import { GoalPicker } from '../components/GoalPicker';
import { GoalSheet } from './GoalSheets';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Feedback';
import { useI18n } from '../i18n';

const toInput = (cents: number, sep: ',' | '.') => String(cents / 100).replace('.', sep);

/** Editar o borrar un movimiento. Si es una aportación o retirada, también su objetivo: editarlo o borrarlo actualiza el objetivo. */
export function EditTransactionSheet({ transaction: tx, profile, goals: allGoals, onClose }: { transaction: Transaction; profile: Profile; goals: readonly SavingsGoal[]; onClose: () => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const [amount, setAmount] = useState(toInput(tx.amount, i18n.decimalSeparator));
  const [cat, setCat] = useState(`${tx.categoryId}|${tx.subcategory}`);
  const [description, setDescription] = useState(tx.description);
  const [date, setDate] = useState(tx.date);
  const [error, setError] = useState<MessageKey | null>(null);
  const [goalId, setGoalId] = useState<string | null>(tx.goalId ?? null);
  const [creatingGoal, setCreatingGoal] = useState(false);
  // Los finalizados no reciben aportaciones nuevas, salvo el que ya tenía este movimiento.
  const goals = sortGoals(allGoals.filter((g) => !g.finishedAt || g.id === tx.goalId));
  const [selCat, selSub] = cat.split('|') as [CategoryId, string];
  const goalMove = isGoalMovement(selCat, selSub);
  const today = toISODate(new Date());
  const list = profile.categories.filter((c) => c.kind === tx.type);
  // La categoría y subcategoría que ya tiene el movimiento siempre aparecen, aunque ya no estén.
  const groups = [...list.map((c) => c.id), ...(list.some((c) => c.id === tx.categoryId) ? [] : [tx.categoryId])].map((id) => {
    const subs = subcategoriesOf(profile.categories, id);
    return { id, subcategories: id === tx.categoryId && !subs.includes(tx.subcategory) ? [...subs, tx.subcategory] : subs };
  });

  const save = async () => {
    const [categoryId, subcategory] = cat.split('|') as [CategoryId, string];
    const r = await updateTransaction(tx.id, { type: tx.type, categoryId, subcategory, amount: parseAmount(amount), date, description, goalId: goalMove ? goalId : null });
    if (!r.ok) return setError(`error.${Object.values(r.errors)[0] ?? 'generic'}` as MessageKey);
    onClose();
    toast(t('common.saved'));
  };
  const remove = async () => {
    // Un fijo confirmado se borra de verdad: ese mes no vuelve a quedar pendiente.
    if (tx.recurringId) {
      const r = await deleteConfirmedRecurring(tx.id);
      onClose();
      if (r) toast(t('edit.deleted'), { label: t('common.undo'), run: () => void undoDelete(r.transaction, r.month) });
      return;
    }
    const removed = await deleteTransaction(tx.id);
    onClose();
    if (removed) toast(t('edit.deleted'), { label: t('common.undo'), run: () => void restoreTransaction(removed) });
  };
  const undoDelete = async (t: typeof tx, month: string | null) => {
    await restoreTransaction(t);
    if (month && t.recurringId) await unskipRecurring(t.recurringId, month);
  };
  /** Deshace la confirmación de un fijo: deja de contar y vuelve a «Próximos pagos». */
  const backToUpcoming = async () => {
    const removed = await unconfirmRecurring(tx.id);
    onClose();
    if (removed) toast(t('edit.backToUpcomingDone'), { label: t('common.undo'), run: () => void restoreTransaction(removed) });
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
      <MoneyInput className="field num" id="edit-amount" value={amount} onChange={setAmount} />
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
      {goalMove && <GoalPicker goals={goals} value={goalId} onChange={setGoalId} onCreate={() => setCreatingGoal(true)} />}
      <label className="field-label" htmlFor="edit-description">{t('edit.description')}</label>
      <input className="field" id="edit-description" maxLength={60} value={description} onChange={(e) => setDescription(e.target.value)} />
      <label className="field-label" htmlFor="edit-date">{t('edit.date')}</label>
      <input className="field" id="edit-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />
      {error && <p className="error">{t(error)}</p>}
      {tx.recurringId && (
        <>
          <button className="btn btn-block" style={{ marginTop: 16 }} onClick={() => void backToUpcoming()}>
            <Icon name="rotate-ccw" size={18} /> {t('edit.backToUpcoming')}
          </button>
          <p className="note edit-fixed-note">{t('edit.backToUpcomingHint')}</p>
          <button className="btn btn-block" style={{ marginTop: 8 }} onClick={() => void stop()}>
            <Icon name="pause" size={18} /> {t('edit.stopRepeating')}
          </button>
        </>
      )}
      <div className="sheet-actions">
        <button className="btn btn-danger" onClick={() => void remove()}>
          <Icon name="trash-2" size={18} /> {t('common.delete')}
        </button>
        <button className="btn btn-primary" onClick={() => void save()}>{t('common.save')}</button>
      </div>
      {creatingGoal && <GoalSheet onClose={() => setCreatingGoal(false)} onCreated={(g) => setGoalId(g.id)} />}
    </Sheet>
  );
}
