// Editar o borrar un movimiento (con «Deshacer» al borrar).
import { useState } from 'react';
import { BUCKETS, INCOME_CATEGORY, subcategoriesOf } from '../../core/categories';
import { parseAmount } from '../../core/money';
import type { CategoryId, Profile, Transaction } from '../../core/types';
import { deleteTransaction, restoreTransaction, resumeRecurring, stopRecurring, updateTransaction } from '../../data';
import { Sheet } from '../components/Sheet';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Feedback';
import { centsToInput } from '../format';

export function EditTransactionSheet({ transaction: t, profile, onClose }: { transaction: Transaction; profile: Profile; onClose: () => void }) {
  const toast = useToast();
  const [amount, setAmount] = useState(centsToInput(t.amount));
  const [cat, setCat] = useState(`${t.categoryId}|${t.subcategory}`);
  const [description, setDescription] = useState(t.description);
  const [date, setDate] = useState(t.date);
  const [error, setError] = useState('');
  const groups = (t.type === 'ingreso' ? [INCOME_CATEGORY] : BUCKETS).map((g) => {
    const subs = subcategoriesOf(g.id, profile.customSubcategories);
    // La subcategoría que ya tiene el movimiento siempre aparece, aunque se haya quitado.
    return { id: g.id, name: g.name, subcategories: g.id === t.categoryId && !subs.includes(t.subcategory) ? [...subs, t.subcategory] : subs };
  });
  const stop = async () => {
    if (!t.recurringId) return;
    const id = t.recurringId;
    await stopRecurring(id);
    onClose();
    toast('Ya no se repetirá', { label: 'Deshacer', run: () => void resumeRecurring(id) });
  };

  const save = async () => {
    const [categoryId, subcategory] = cat.split('|') as [CategoryId, string];
    const r = await updateTransaction(t.id, { type: t.type, categoryId, subcategory, amount: parseAmount(amount), date, description });
    if (!r.ok) return setError(Object.values(r.errors)[0] ?? 'Revisa los datos');
    onClose();
    toast('Guardado');
  };
  const remove = async () => {
    const removed = await deleteTransaction(t.id);
    onClose();
    if (removed) toast('Movimiento eliminado', { label: 'Deshacer', run: () => void restoreTransaction(removed) });
  };

  return (
    <Sheet title="Editar movimiento" subtitle={t.recurringId ? 'Movimiento fijo: los cambios solo afectan a este mes.' : undefined} onClose={onClose}>
      <label className="field-label" htmlFor="edit-amount">Cantidad (€)</label>
      <input className="field num" id="edit-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <label className="field-label" htmlFor="edit-category">Categoría</label>
      <select className="field" id="edit-category" value={cat} onChange={(e) => setCat(e.target.value)}>
        {groups.map((g) => (
          <optgroup key={g.id} label={g.name}>
            {g.subcategories.map((s) => (
              <option key={s} value={`${g.id}|${s}`}>{s}</option>
            ))}
          </optgroup>
        ))}
      </select>
      <label className="field-label" htmlFor="edit-description">Descripción</label>
      <input className="field" id="edit-description" maxLength={60} value={description} onChange={(e) => setDescription(e.target.value)} />
      <label className="field-label" htmlFor="edit-date">Fecha</label>
      <input className="field" id="edit-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      {error && <p className="error">{error}</p>}
      {t.recurringId && (
        <button className="btn btn-block" style={{ marginTop: 16 }} onClick={() => void stop()}>
          <Icon name="pause" size={18} /> Dejar de repetir cada mes
        </button>
      )}
      <div className="sheet-actions">
        <button className="btn btn-danger" onClick={() => void remove()}>
          <Icon name="trash-2" size={18} /> Eliminar
        </button>
        <button className="btn btn-primary" onClick={() => void save()}>Guardar</button>
      </div>
    </Sheet>
  );
}
