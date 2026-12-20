// Panel desplegable del botón +: gasto o ingreso, categoría, subcategoría (con «Añadir»),
// descripción, fecha y opción de repetirlo cada mes. Cerrar (X, fondo o Esc) descarta lo escrito.
import { useEffect, useRef, useState } from 'react';
import { BUCKETS, subcategoriesOf } from '../../core/categories';
import { parseAmount } from '../../core/money';
import type { CategoryId, ISODate, Profile, TransactionType } from '../../core/types';
import type { MessageKey } from '../../i18n';
import { addCustomSubcategory, addRecurring, addTransaction } from '../../data';
import { CATEGORY_COLOR } from '../../styles/palette';
import { CATEGORY_ICON } from '../components/CategoryIcon';
import { Segmented } from '../components/Controls';
import { useToast } from '../components/Feedback';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import { useI18n } from '../i18n';

type Props = { profile: Profile; initialDate: ISODate; onClose: () => void };

function saveLabel(type: TransactionType, categoryId: CategoryId, fixed: boolean): MessageKey {
  if (type === 'ingreso') return fixed ? 'add.addIncomeFixed' : 'add.addIncome';
  if (categoryId === 'aho') return fixed ? 'add.saveToSavingsFixed' : 'add.saveToSavings';
  if (categoryId === 'inv') return fixed ? 'add.saveToInvestmentFixed' : 'add.saveToInvestment';
  return fixed ? 'add.addExpenseFixed' : 'add.addExpense';
}

export function AddSheet({ profile, initialDate, onClose }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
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
  const [error, setError] = useState<MessageKey | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  useEffect(() => amountRef.current?.focus(), []);

  const chooseCategory = (c: CategoryId) => {
    setCategoryId(c);
    setSubcategory(subcategoriesOf(c, custom)[0]);
    setNewSub(null);
  };
  const chooseType = (x: TransactionType) => {
    setType(x);
    chooseCategory(x === 'ingreso' ? 'ing' : 'nec');
  };
  const saveSubcategory = async () => {
    const r = await addCustomSubcategory(categoryId, newSub ?? '');
    if (!r.ok) return setError(`error.${r.error}`);
    setError(null);
    setSubcategory(r.name);
    setNewSub(null);
  };

  const save = async () => {
    const input = { type, categoryId, subcategory, amount: parseAmount(amountText), date, description };
    if (fixed) {
      const r = await addRecurring(input);
      if (!r.ok) return setError(`error.${Object.values(r.errors)[0] ?? 'generic'}` as MessageKey);
      onClose();
      toast(t('add.fixedToast', { amount: i18n.euros(r.rule.amount), sub: i18n.sub(r.rule.subcategory) }));
      return;
    }
    const r = await addTransaction(input);
    if (!r.ok) {
      setError(`error.${Object.values(r.errors)[0] ?? 'generic'}` as MessageKey);
      return amountRef.current?.focus();
    }
    onClose();
    toast(`${i18n.signedEuros(r.transaction.amount, r.transaction.type)} · ${i18n.sub(r.transaction.subcategory)}`);
  };

  return (
    <Sheet title={t('add.title')} onClose={onClose}>
      <Segmented label={t('add.typeLabel')} value={type} onChange={chooseType} options={[{ value: 'gasto', label: t('type.gasto') }, { value: 'ingreso', label: t('type.ingreso') }]} />
      <label className="amount">
        <input
          ref={amountRef}
          id="amount"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          aria-label={t('add.amountAria')}
          value={amountText}
          style={{ width: `${Math.max(1, amountText.length) * 0.62 + 0.3}em` }}
          onChange={(e) => setAmountText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void save()}
        />
        <span>€</span>
      </label>
      {type === 'gasto' && (
        <div className="categories" role="group" aria-label={t('add.categoryLabel')}>
          {BUCKETS.map((b) => (
            <button key={b.id} className="category" aria-pressed={categoryId === b.id} onClick={() => chooseCategory(b.id)}>
              <span className="category-icon" style={{ background: CATEGORY_COLOR[b.id], color: '#fff' }}>
                <Icon name={CATEGORY_ICON[b.id]} size={16} />
              </span>
              <span className="category-name">{i18n.category(b.id)}</span>
            </button>
          ))}
        </div>
      )}
      <div className="subcategories chips" role="group" aria-label={t('add.subcategoryLabel')}>
        {subcategoriesOf(categoryId, custom).map((o) => (
          <button key={o} className="chip" aria-pressed={o === subcategory} onClick={() => setSubcategory(o)}>
            {i18n.sub(o)}
          </button>
        ))}
        {newSub === null ? (
          <button className="chip-add" onClick={() => setNewSub('')}>
            <Icon name="plus" size={15} /> {t('add.newSub')}
          </button>
        ) : (
          <div className="chip-input">
            <input className="field" id="new-subcategory" autoFocus maxLength={24} placeholder={t('add.newSubPlaceholder')} value={newSub} onChange={(e) => setNewSub(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void saveSubcategory()} />
            <button className="btn btn-brand" onClick={() => void saveSubcategory()}>{t('add.create')}</button>
          </div>
        )}
      </div>
      <input className="field" id="description" placeholder={t('add.description')} maxLength={60} autoComplete="off" value={description} onChange={(e) => setDescription(e.target.value)} />
      <label className="field-label" htmlFor="date">{fixed ? t('add.firstTime') : t('add.date')}</label>
      <input className="field" id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <button className="switch-row" role="switch" aria-checked={fixed} onClick={() => setFixed((f) => !f)}>
        <Icon name="repeat" size={20} />
        <span>
          <b>{t('add.fixed')}</b>
          <small>{type === 'ingreso' ? t('add.fixedHintIncome') : t('add.fixedHintExpense')}</small>
        </span>
        <i className="switch" data-on={fixed} />
      </button>
      {error && <p className="error">{t(error)}</p>}
      <button className="btn btn-primary btn-block" style={{ marginTop: 16 }} onClick={() => void save()}>
        {t(saveLabel(type, categoryId, fixed))}
      </button>
    </Sheet>
  );
}
