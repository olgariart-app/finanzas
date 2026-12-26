// Paneles de los objetivos: crear o editar (con borrar), aportar o retirar, y la meta anual.
import { useState } from 'react';
import { GOAL_ICONS, type GoalInput } from '../../core/goals';
import { parseAmount } from '../../core/money';
import { toISODate } from '../../core/dates';
import type { SavingsGoal, Transaction } from '../../core/types';
import type { MessageKey } from '../../i18n';
import { addGoal, contributeToGoal, deleteGoal, deleteTransaction, restoreGoal, updateGoal, updateProfile } from '../../data';
import { Segmented, MoneyInput } from '../components/Controls';
import { useToast } from '../components/Feedback';
import { Icon } from '../components/Icon';
import { ConfirmSheet, Sheet } from '../components/Sheet';
import { Dialog } from '../components/Dialog';
import { useI18n } from '../i18n';

const toInput = (cents: number, sep: ',' | '.') => (cents ? String(cents / 100).replace('.', sep) : '');

/** Crear o editar un objetivo. `goal` es el guardado (con lo que ya tenía, sin aportaciones). */
/**
 * Crear o editar un objetivo. `goal` es el guardado (con lo que ya tenía, sin aportaciones).
 * Al editar: «Marcar como conseguido» (lo finaliza y conserva todo) o «Eliminar» (borra también
 * sus aportaciones, `movements`, de los meses en que se hicieron; decisión 39).
 */
export function GoalSheet({ goal, movements = [], onClose, onCreated, onFinish }: { goal?: SavingsGoal; movements?: Transaction[]; onClose: () => void; onCreated?: (g: SavingsGoal) => void; onFinish?: () => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const [name, setName] = useState(goal?.name ?? '');
  const [icon, setIcon] = useState<GoalInput['icon']>(goal?.icon ?? 'piggy-bank');
  const [target, setTarget] = useState(toInput(goal?.target ?? 0, i18n.decimalSeparator));
  const [saved, setSaved] = useState(toInput(goal?.saved ?? 0, i18n.decimalSeparator));
  const [hasDate, setHasDate] = useState(!!goal?.targetDate);
  const [date, setDate] = useState(goal?.targetDate ?? toISODate(new Date(new Date().getFullYear() + 1, new Date().getMonth(), 1)));
  const [error, setError] = useState<MessageKey | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const save = async () => {
    const input: GoalInput = { name, icon, target: parseAmount(target), saved: saved.trim() ? parseAmount(saved) : 0, targetDate: hasDate ? date : null };
    const r = goal ? await updateGoal(goal.id, input) : await addGoal(input);
    if (!r.ok) return setError(`error.${Object.values(r.errors)[0]}` as MessageKey);
    onClose();
    if (!goal) onCreated?.(r.goal);
    toast(goal ? t('common.saved') : t('goal.created'));
  };
  const remove = async () => {
    if (!goal) return;
    const removed = await deleteGoal(goal.id);
    onClose();
    if (removed) toast(t('goal.deletedWith', { n: removed.movements.length }), { label: t('common.undo'), run: () => void restoreGoal(removed) });
  };

  if (confirmDelete && goal)
    return (
      <ConfirmSheet
        title={t('goal.deleteTitle', { name: goal.name })}
        text={movements.length ? t('goal.deleteTextMovements', { n: movements.length, amount: i18n.euros(movements.reduce((a, x) => a + x.amount, 0), true) }) : t('goal.deleteTextEmpty')}
        confirmLabel={t('common.delete')}
        onConfirm={() => void remove()}
        onClose={() => setConfirmDelete(false)}
      />
    );

  return (
    <Sheet title={goal ? t('goal.editTitle') : t('goal.newTitle')} onClose={onClose}>
      <label className="field-label" htmlFor="goal-name" style={{ marginTop: 0 }}>{t('goal.name')}</label>
      <input className="field" id="goal-name" maxLength={40} placeholder={t('goal.namePlaceholder')} value={name} onChange={(e) => setName(e.target.value)} />
      <p className="field-label">{t('goal.icon')}</p>
      <div className="icon-picker" role="radiogroup" aria-label={t('goal.icon')}>
        {GOAL_ICONS.map((ic) => (
          <button key={ic} role="radio" aria-checked={icon === ic} aria-label={t(`goalIcon.${ic}`)} onClick={() => setIcon(ic)}>
            <Icon name={ic} size={20} />
          </button>
        ))}
      </div>
      <div className="field-pair">
        <div>
          <label className="field-label" htmlFor="goal-target">{t('goal.target')}</label>
          <MoneyInput className="field num" id="goal-target" value={target} onChange={setTarget} />
        </div>
        <div>
          <label className="field-label" htmlFor="goal-saved">{t('goal.saved')}</label>
          <MoneyInput className="field num" id="goal-saved" placeholder="0" value={saved} onChange={setSaved} />
        </div>
      </div>
      <button className="switch-row" role="switch" aria-checked={hasDate} onClick={() => setHasDate((v) => !v)}>
        <Icon name="calendar-days" size={20} />
        <span>
          <b>{t('goal.hasDate')}</b>
          <small>{t('goal.hasDateHint')}</small>
        </span>
        <i className="switch" data-on={hasDate} />
      </button>
      {hasDate && (
        <>
          <label className="field-label" htmlFor="goal-date">{t('goal.date')}</label>
          <input className="field" id="goal-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </>
      )}
      {error && <p className="error">{t(error)}</p>}
      {goal ? (
        <>
        <div className="sheet-actions">
          <button className="btn btn-danger" onClick={() => setConfirmDelete(true)}>
            <Icon name="trash-2" size={18} /> {t('common.delete')}
          </button>
          <button className="btn btn-primary" onClick={() => void save()}>{t('common.save')}</button>
        </div>
        {onFinish && !goal.finishedAt && (
          <button className="btn btn-block" style={{ marginTop: 8 }} onClick={() => { onClose(); onFinish(); }}>
            <Icon name="flag" size={17} /> {t('goals.finish')}
          </button>
        )}
        <p className="note" style={{ marginTop: 10 }}>{t('goal.finishOrDelete')}</p>
        </>
      ) : (
        <button className="btn btn-primary btn-block" style={{ marginTop: 16 }} onClick={() => void save()}>{t('goal.create')}</button>
      )}
    </Sheet>
  );
}

/**
 * Aportar o retirar dinero de un objetivo. Crea un único movimiento vinculado (gasto en Ahorro
 * › Objetivo o ingreso › Ahorros), igual que desde el botón +. `saved` = lo ahorrado ahora.
 */
export function ContributeSheet({ goal, saved, onClose }: { goal: SavingsGoal; saved: number; onClose: () => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const today = toISODate(new Date());
  const [mode, setMode] = useState<'add' | 'withdraw'>('add');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [error, setError] = useState<MessageKey | null>(null);
  const save = async () => {
    const r = await contributeToGoal(goal.id, { mode, amount: parseAmount(amount), date });
    if (!r.ok) return setError(`error.${Object.values(r.errors)[0] ?? 'generic'}` as MessageKey);
    onClose();
    const tx = r.transaction;
    toast(t(mode === 'add' ? 'goal.contributed' : 'goal.withdrawn', { amount: i18n.euros(tx.amount, true), name: goal.name }), { label: t('common.undo'), run: () => void deleteTransaction(tx.id) });
  };
  return (
    <Sheet title={t('goal.contributeTitle', { name: goal.name })} subtitle={t('goal.contributeSub', { saved: i18n.euros(saved) })} onClose={onClose}>
      <Segmented label={t('goal.amount')} value={mode} onChange={setMode} options={[{ value: 'add', label: t('goals.contribute') }, { value: 'withdraw', label: t('goals.withdraw') }]} />
      <label className="amount">
        <MoneyInput
          id="contribution"
          placeholder="0"
          aria-label={t('goal.amount')}
          value={amount}
          style={{ width: `${Math.max(1, amount.length) * 0.62 + 0.3}em` }}
          onChange={setAmount}
          onKeyDown={(e) => e.key === 'Enter' && void save()}
        />
        <span>€</span>
      </label>
      <label className="field-label" htmlFor="contribution-date">{t('add.date')}</label>
      <input className="field" id="contribution-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />
      {error && <p className="error">{t(error)}</p>}
      <button className="btn btn-primary btn-block" style={{ marginTop: 16 }} onClick={() => void save()}>{mode === 'add' ? t('goals.contribute') : t('goals.withdraw')}</button>
      <p className="note" style={{ marginTop: 12 }}>{t('goals.note')}</p>
    </Sheet>
  );
}

/**
 * Meta de ahorro anual (opcional). Vacía = sin meta. `onboarding`: se ofrece al empezar de cero,
 * con un texto de introducción y «Ahora no».
 */
export function YearGoalSheet({ current, onClose, onboarding = false }: { current: number; onClose: () => void; onboarding?: boolean }) {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const [value, setValue] = useState(toInput(current, i18n.decimalSeparator));
  const remove = async () => {
    await updateProfile({ annualSavingsGoal: 0 });
    onClose();
    toast(t('goals.yearRemoved'), { label: t('common.undo'), run: () => void updateProfile({ annualSavingsGoal: current }) });
  };
  const [error, setError] = useState<MessageKey | null>(null);
  const save = async () => {
    const v = value.trim() ? parseAmount(value) : 0;
    if (v === null || v < 0) return setError('error.invalidAmount');
    await updateProfile({ annualSavingsGoal: v });
    onClose();
    toast(t('common.saved'));
  };
  return (
    <Dialog title={onboarding ? t('goals.yearOnboardTitle') : t('goals.yearTitle')} onClose={onClose}>
      {onboarding && <p className="dialog-sub">{t('goals.yearOnboardText')}</p>}
      <label className="field-label" htmlFor="year-goal" style={onboarding ? undefined : { marginTop: 0 }}>{t('goals.yearLabel')}</label>
      <MoneyInput className="field num" id="year-goal" placeholder={t('goals.yearPlaceholder')} value={value} onChange={setValue} onKeyDown={(e) => e.key === 'Enter' && void save()} />
      {error && <p className="error">{t(error)}</p>}
      <button className="btn btn-primary btn-block" style={{ marginTop: 16 }} onClick={() => void save()}>{t('common.save')}</button>
      {onboarding ? (
        <button className="btn btn-block" style={{ marginTop: 8 }} onClick={onClose}>{t('goals.yearLater')}</button>
      ) : (
        current > 0 && (
          <button className="btn btn-block btn-danger-quiet" style={{ marginTop: 8 }} onClick={() => void remove()}>{t('goals.yearRemove')}</button>
        )
      )}
    </Dialog>
  );
}
