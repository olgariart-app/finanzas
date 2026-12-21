// Panel desplegable del botón +: gasto o ingreso, categoría, subcategoría (con «Añadir»),
// descripción, fecha y opción de repetirlo cada mes. Cerrar (X, fondo o Esc) descarta lo escrito.
import { useRef, useState, type TouchEvent } from 'react';
import { isGoalMovement, subcategoriesOf } from '../../core/categories';
import { activeGoals, sortGoals } from '../../core/goals';
import { toISODate } from '../../core/dates';
import { parseAmount } from '../../core/money';
import type { CategoryId, ISODate, Profile, SavingsGoal, TransactionType } from '../../core/types';
import type { MessageKey } from '../../i18n';
import { addRecurring, addSubcategoryTo, addTransaction } from '../../data';
import { Segmented } from '../components/Controls';
import { useToast } from '../components/Feedback';
import { Icon } from '../components/Icon';
import type { IconName } from '../components/iconPaths';
import { Sheet } from '../components/Sheet';
import { GoalPicker } from '../components/GoalPicker';
import { GoalSheet } from './GoalSheets';
import { useI18n } from '../i18n';

type Props = { profile: Profile; goals: readonly SavingsGoal[]; initialDate: ISODate; initialFixed?: boolean; onClose: () => void };

function saveLabel(type: TransactionType, categoryId: CategoryId, fixed: boolean): MessageKey {
  if (type === 'ingreso') return fixed ? 'add.addIncomeFixed' : 'add.addIncome';
  if (categoryId === 'aho') return fixed ? 'add.saveToSavingsFixed' : 'add.saveToSavings';
  if (categoryId === 'inv') return fixed ? 'add.saveToInvestmentFixed' : 'add.saveToInvestment';
  return fixed ? 'add.addExpenseFixed' : 'add.addExpense';
}

export function AddSheet({ profile, goals: allGoals, initialDate, initialFixed = false, onClose }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const cats = profile.categories;
  const firstOf = (kind: TransactionType) => cats.find((c) => c.kind === kind)?.id ?? (kind === 'ingreso' ? 'ing' : 'nec');
  const [type, setType] = useState<TransactionType>('gasto');
  const [categoryId, setCategoryId] = useState<CategoryId>(() => firstOf('gasto'));
  const [subcategory, setSubcategory] = useState(() => subcategoriesOf(cats, firstOf('gasto'))[0] ?? '');
  const [amountText, setAmountText] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(initialDate);
  const [fixed, setFixed] = useState(initialFixed);
  const [newSub, setNewSub] = useState<string | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  // Aportación (Ahorro › Objetivo) o retirada (Ingreso › Ahorros): ¿a qué objetivo? Con un solo
  // objetivo se elige solo; con varios hay que elegirlo (no se asigna a ninguno por defecto).
  const goals = sortGoals(activeGoals(allGoals));
  const [goalId, setGoalId] = useState<string | null>(null);
  const [creatingGoal, setCreatingGoal] = useState(false);
  const goalMove = !fixed && isGoalMovement(categoryId, subcategory);
  const chosenGoal = goalId ?? (goals.length === 1 ? goals[0].id : null);
  const today = toISODate(new Date());

  const chooseCategory = (c: CategoryId) => {
    setCategoryId(c);
    setSubcategory(subcategoriesOf(cats, c)[0] ?? '');
    setNewSub(null);
  };
  const [slide, setSlide] = useState<'' | 'from-right' | 'from-left'>('');
  const chooseType = (x: TransactionType) => {
    if (x === type) return;
    setSlide(x === 'ingreso' ? 'from-right' : 'from-left');
    setType(x);
    chooseCategory(firstOf(x));
  };
  // Deslizar en horizontal cambia entre gasto (derecha) e ingreso (izquierda). No cuenta si
  // el gesto empieza en un campo de texto o si es más vertical que horizontal.
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: TouchEvent) => {
    const el = e.target as HTMLElement;
    touch.current = el.closest('input, textarea, select') ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e: TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    chooseType(dx < 0 ? 'ingreso' : 'gasto');
  };
  const saveSubcategory = async () => {
    const r = await addSubcategoryTo(categoryId, newSub ?? '', i18n.sub);
    if (!r.ok) return setError(`error.${r.error}` as MessageKey);
    setError(null);
    setSubcategory(r.key);
    setNewSub(null);
  };

  const save = async () => {
    if (goalMove && goals.length > 0 && !chosenGoal) return setError('error.goalRequired');
    const input = { type, categoryId, subcategory, amount: parseAmount(amountText), date, description, goalId: goalMove ? chosenGoal : null };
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
      return;
    }
    onClose();
    toast(`${i18n.signedEuros(r.transaction.amount, r.transaction.type)} · ${i18n.sub(r.transaction.subcategory)}`);
  };

  return (
    <Sheet title={t('add.title')} onClose={onClose}>
      <div className={`swipe-area ${slide}`} key={type} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onAnimationEnd={() => setSlide('')}>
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
        <span>{i18n.currencySymbol}</span>
      </label>
      {(type === 'gasto' || i18n.incomeCategories.length > 1) && (
        <div className="categories" role="group" aria-label={t('add.categoryLabel')}>
          {(type === 'gasto' ? i18n.expenseCategories : i18n.incomeCategories).map((b) => (
            <button key={b.id} className="category" aria-pressed={categoryId === b.id} onClick={() => chooseCategory(b.id)}>
              <span className="category-icon" style={{ background: i18n.categoryColor(b.id), color: '#fff' }}>
                <Icon name={i18n.categoryIcon(b.id) as IconName} size={16} />
              </span>
              <span className="category-name">{i18n.category(b.id)}</span>
            </button>
          ))}
        </div>
      )}
      <div className="subcategories chips" role="group" aria-label={t('add.subcategoryLabel')}>
        {subcategoriesOf(cats, categoryId).map((o) => (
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
            <input className="field" id="new-subcategory" maxLength={24} placeholder={t('add.newSubPlaceholder')} value={newSub} onChange={(e) => setNewSub(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void saveSubcategory()} />
            <button className="btn btn-brand" onClick={() => void saveSubcategory()}>{t('add.create')}</button>
          </div>
        )}
      </div>
      {goalMove && <GoalPicker goals={goals} value={chosenGoal} onChange={setGoalId} onCreate={() => setCreatingGoal(true)} />}
      <input className="field" id="description" placeholder={t('add.description')} maxLength={60} autoComplete="off" value={description} onChange={(e) => setDescription(e.target.value)} />
      <label className="field-label" htmlFor="date">{fixed ? t('add.firstTime') : t('add.date')}</label>
      <input className="field" id="date" type="date" max={fixed ? undefined : today} value={date} onChange={(e) => setDate(e.target.value)} />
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
      </div>
      {creatingGoal && <GoalSheet onClose={() => setCreatingGoal(false)} onCreated={(g) => setGoalId(g.id)} />}
    </Sheet>
  );
}
