// Panel desplegable del botón +: gasto o ingreso, categoría, subcategoría (con «Añadir»),
// descripción, fecha y opción de repetirlo cada mes.
import { useEffect, useRef, useState } from 'react';
import { BUCKETS, isSavingCategory, subcategoriesOf } from '../../core/categories';
import { parseAmount } from '../../core/money';
import type { BucketId, CategoryId, ISODate, Profile, TransactionType } from '../../core/types';
import { addCustomSubcategory, addRecurring, addTransaction } from '../../data';
import { CATEGORY_COLOR } from '../../styles/palette';
import { CATEGORY_ICON } from '../components/CategoryIcon';
import { Segmented } from '../components/Controls';
import { useToast } from '../components/Feedback';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import { euros, signedEuros } from '../format';

type Props = { profile: Profile; initialDate: ISODate; onClose: () => void };

export function AddSheet({ profile, initialDate, onClose }: Props) {
  const toast = useToast();
  const custom = profile.customSubcategories;
  const [type, setType] = useState<TransactionType>('gasto');
  const [categoryId, setCategoryId] = useState<CategoryId>('nec');
  const [subcategory, setSubcategory] = useState(subcategoriesOf('nec')[0]);
  const [amountText, setAmountText] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(initialDate);
  const [fixed, setFixed] = useState(false);
  const [newSub, setNewSub] = useState<string | null>(null);
  const [error, setError] = useState('');
  const amountRef = useRef<HTMLInputElement>(null);
  useEffect(() => amountRef.current?.focus(), []);

  const chooseCategory = (c: CategoryId) => {
    setCategoryId(c);
    setSubcategory(subcategoriesOf(c, custom)[0]);
    setNewSub(null);
  };
  const chooseType = (t: TransactionType) => {
    setType(t);
    chooseCategory(t === 'ingreso' ? 'ing' : 'nec');
  };
  const saveSubcategory = async () => {
    const r = await addCustomSubcategory(categoryId, newSub ?? '');
    if (!r.ok) return setError(r.error);
    setError('');
    setSubcategory(r.name);
    setNewSub(null);
  };

  const save = async () => {
    const input = { type, categoryId, subcategory, amount: parseAmount(amountText), date, description };
    if (fixed) {
      const r = await addRecurring(input);
      if (!r.ok) return setError(Object.values(r.errors)[0] ?? 'Revisa los datos');
      onClose();
      toast(`Fijo cada mes · ${euros(r.rule.amount)} · ${r.rule.subcategory}`);
      return;
    }
    const r = await addTransaction(input);
    if (!r.ok) {
      setError(Object.values(r.errors)[0] ?? 'Revisa los datos');
      return amountRef.current?.focus();
    }
    onClose();
    toast(`${signedEuros(r.transaction.amount, r.transaction.type)} · ${r.transaction.subcategory}`);
  };

  const options = subcategoriesOf(categoryId, custom);
  const label = type === 'ingreso' ? 'Añadir ingreso' : isSavingCategory(categoryId) ? `Guardar en ${categoryId === 'aho' ? 'ahorro' : 'inversión'}` : 'Añadir gasto';

  return (
    <Sheet title="Nuevo movimiento" onClose={onClose}>
      <Segmented label="Tipo de movimiento" value={type} onChange={chooseType} options={[{ value: 'gasto', label: 'Gasto' }, { value: 'ingreso', label: 'Ingreso' }]} />
      <label className="amount">
        <input
          ref={amountRef}
          id="amount"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          aria-label="Cantidad en euros"
          value={amountText}
          style={{ width: `${Math.max(1, amountText.length) * 0.62 + 0.3}em` }}
          onChange={(e) => setAmountText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void save()}
        />
        <span>€</span>
      </label>
      {type === 'gasto' && (
        <div className="categories" role="group" aria-label="Categoría">
          {BUCKETS.map((b) => (
            <button key={b.id} className="category" aria-pressed={categoryId === b.id} onClick={() => chooseCategory(b.id as BucketId)}>
              <span className="category-icon" style={{ background: CATEGORY_COLOR[b.id], color: '#fff' }}>
                <Icon name={CATEGORY_ICON[b.id]} size={16} />
              </span>
              {b.name}
            </button>
          ))}
        </div>
      )}
      <div className="subcategories chips" role="group" aria-label="Subcategoría">
        {options.map((o) => (
          <button key={o} className="chip" aria-pressed={o === subcategory} onClick={() => setSubcategory(o)}>
            {o}
          </button>
        ))}
        {newSub === null ? (
          <button className="chip-add" onClick={() => setNewSub('')}>
            <Icon name="plus" size={15} /> Añadir
          </button>
        ) : (
          <div className="chip-input">
            <input className="field" id="new-subcategory" autoFocus maxLength={24} placeholder="Nueva subcategoría" value={newSub} onChange={(e) => setNewSub(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void saveSubcategory()} />
            <button className="btn btn-brand" onClick={() => void saveSubcategory()}>Crear</button>
          </div>
        )}
      </div>
      <input className="field" id="description" placeholder="Descripción (opcional)" maxLength={60} autoComplete="off" value={description} onChange={(e) => setDescription(e.target.value)} />
      <label className="field-label" htmlFor="date">{fixed ? 'Primera vez' : 'Fecha'}</label>
      <input className="field" id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <button className="switch-row" role="switch" aria-checked={fixed} onClick={() => setFixed((f) => !f)}>
        <Icon name="repeat" size={20} />
        <span>
          <b>Fijo cada mes</b>
          <small>{type === 'ingreso' ? 'Como el salario: se apunta solo cada mes.' : 'Como el alquiler: se apunta solo cada mes.'}</small>
        </span>
        <i className="switch" data-on={fixed} />
      </button>
      {error && <p className="error">{error}</p>}
      <button className="btn btn-primary btn-block" style={{ marginTop: 16 }} onClick={() => void save()}>
        {fixed ? `${label} fijo` : label}
      </button>
    </Sheet>
  );
}
