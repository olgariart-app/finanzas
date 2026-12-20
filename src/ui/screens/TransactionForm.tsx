// Formulario para añadir un gasto o un ingreso.
import { useEffect, useRef, useState } from 'react';
import { BUCKETS, INCOME_CATEGORY, subcategoriesOf } from '../../core/categories';
import { parseAmount } from '../../core/money';
import type { BucketId, CategoryId, ISODate, TransactionType } from '../../core/types';
import { addTransaction } from '../../data';
import { Chips, Segmented } from '../components/Controls';
import { CATEGORY_ICON } from '../components/CategoryIcon';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Feedback';
import { signedEuros } from '../format';
import { CATEGORY_COLOR } from '../../styles/palette';

type Props = { initialDate: ISODate; focusKey: number };

export function TransactionForm({ initialDate, focusKey }: Props) {
  const toast = useToast();
  const [type, setType] = useState<TransactionType>('gasto');
  const [categoryId, setCategoryId] = useState<CategoryId>('nec');
  const [subcategory, setSubcategory] = useState(BUCKETS[0].subcategories[0]);
  const [amountText, setAmountText] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(initialDate);
  const [error, setError] = useState('');
  const amountRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDate(initialDate);
    if (focusKey) amountRef.current?.focus();
  }, [initialDate, focusKey]);

  const chooseType = (t: TransactionType) => {
    setType(t);
    const c: CategoryId = t === 'ingreso' ? 'ing' : 'nec';
    setCategoryId(c);
    setSubcategory(subcategoriesOf(c)[0]);
  };
  const chooseCategory = (c: BucketId) => {
    setCategoryId(c);
    setSubcategory(subcategoriesOf(c)[0]);
  };

  const save = async () => {
    const r = await addTransaction({ type, categoryId, subcategory, amount: parseAmount(amountText), date, description });
    if (!r.ok) {
      setError(Object.values(r.errors)[0] ?? 'Revisa los datos');
      amountRef.current?.focus();
      return;
    }
    setError('');
    setAmountText('');
    setDescription('');
    toast(`${signedEuros(r.transaction.amount, r.transaction.type)} · ${r.transaction.subcategory}`);
  };

  const isSaving = categoryId === 'aho' || categoryId === 'inv';
  const label = type === 'ingreso' ? 'Añadir ingreso' : isSaving ? `Guardar en ${categoryId === 'aho' ? 'ahorro' : 'inversión'}` : 'Añadir gasto';

  return (
    <section className="card" aria-label="Nuevo movimiento">
      <Segmented
        label="Tipo de movimiento"
        value={type}
        onChange={chooseType}
        options={[
          { value: 'gasto', label: 'Gasto' },
          { value: 'ingreso', label: 'Ingreso' },
        ]}
      />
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
            <button key={b.id} className="category" aria-pressed={categoryId === b.id} onClick={() => chooseCategory(b.id)}>
              <span className="category-icon" style={categoryId === b.id ? { background: CATEGORY_COLOR[b.id], color: '#252523' } : undefined}>
                <Icon name={CATEGORY_ICON[b.id]} size={16} />
              </span>
              {b.name}
            </button>
          ))}
        </div>
      )}
      <div className="subcategories">
        <Chips label="Subcategoría" options={type === 'ingreso' ? INCOME_CATEGORY.subcategories : subcategoriesOf(categoryId)} value={subcategory} onChange={setSubcategory} />
      </div>
      <div className="field-row">
        <input className="field" id="description" placeholder="Descripción" maxLength={60} autoComplete="off" value={description} onChange={(e) => setDescription(e.target.value)} />
        <input className="field" id="date" type="date" aria-label="Fecha" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      {error && <p className="error">{error}</p>}
      <button className="btn btn-primary btn-block" style={{ marginTop: 16 }} onClick={() => void save()}>
        {label}
      </button>
    </section>
  );
}
