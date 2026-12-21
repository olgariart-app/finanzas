// Editar un ingreso o gasto fijo desde un mes: nombre, importe, categoría, subcategoría y día.
// Los meses anteriores conservan su configuración y los movimientos confirmados no cambian
// (decisión 38). Ej.: salario de 1500 € hasta junio y de 1700 € desde julio.
import { useState } from 'react';
import { subcategoriesOf } from '../../core/categories';
import { parseAmount } from '../../core/money';
import { monthOf } from '../../core/monthPlan';
import { addMonths, configAt, parseMonthKey } from '../../core/recurring';
import type { CategoryId, MonthKey, RecurringRule } from '../../core/types';
import type { MessageKey } from '../../i18n';
import { editRecurring, restoreRecurring, type LiveState } from '../../data';
import { useToast } from '../components/Feedback';
import { Sheet } from '../components/Sheet';
import { useI18n } from '../i18n';
import { useFixedName } from './ConfirmFixedDialog';

type Props = { data: LiveState; rule: RecurringRule; from: MonthKey; today: string; onClose: () => void };

export function EditFixedSheet({ data, rule, from: initialFrom, today, onClose }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const nameOf = useFixedName();
  const cfg = configAt(rule, initialFrom);
  const [from, setFrom] = useState<MonthKey>(initialFrom);
  const [description, setDescription] = useState(cfg.description);
  const [amount, setAmount] = useState(String(cfg.amount / 100).replace('.', i18n.decimalSeparator));
  const [cat, setCat] = useState(`${cfg.categoryId}|${cfg.subcategory}`);
  const [day, setDay] = useState(cfg.dayOfMonth);
  const [error, setError] = useState<MessageKey | null>(null);

  // Desde el mes en curso (o el de inicio, si aún no ha llegado) hasta un año después.
  const first = monthOf(today) < rule.startMonth ? rule.startMonth : monthOf(today);
  const options = Array.from({ length: 13 }, (_, i) => addMonths(first, i));
  if (!options.includes(from)) options.unshift(from);
  const groups = data.profile.categories.filter((c) => c.kind === rule.type);
  const [selCat, selSub] = cat.split('|') as [CategoryId, string];
  const subs = subcategoriesOf(data.profile.categories, selCat);
  if (selCat === cfg.categoryId && !subs.includes(cfg.subcategory)) subs.push(cfg.subcategory);

  const save = async () => {
    const r = await editRecurring(rule.id, from, { categoryId: selCat, subcategory: selSub, amount: parseAmount(amount) ?? 0, description, dayOfMonth: day });
    if (!r.ok) return setError(`error.${Object.values(r.errors)[0] ?? 'generic'}` as MessageKey);
    onClose();
    const { year, month } = parseMonthKey(from);
    toast(t('fixed.editedFrom', { name: nameOf({ description, subcategory: selSub }), month: i18n.monthYear(year, month) }), { label: t('common.undo'), run: () => void restoreRecurring(r.previous) });
  };

  return (
    <Sheet title={t('fixed.editTitle')} subtitle={t('fixed.editSub')} onClose={onClose}>
      <label className="field-label" htmlFor="fx-from" style={{ marginTop: 0 }}>{t('fixed.from')}</label>
      <select className="field" id="fx-from" value={from} onChange={(e) => setFrom(e.target.value)}>
        {options.map((k) => {
          const { year, month } = parseMonthKey(k);
          return (
            <option key={k} value={k}>{i18n.monthYear(year, month)}</option>
          );
        })}
      </select>
      <label className="field-label" htmlFor="fx-amount">{t('confirm.amount')}</label>
      <input className="field num" id="fx-amount" inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <label className="field-label" htmlFor="fx-name">{t('fixed.name')}</label>
      <input className="field" id="fx-name" maxLength={60} autoComplete="off" placeholder={i18n.sub(selSub)} value={description} onChange={(e) => setDescription(e.target.value)} />
      <label className="field-label" htmlFor="fx-cat">{t('edit.category')}</label>
      <select className="field" id="fx-cat" value={`${selCat}|${selSub}`} onChange={(e) => setCat(e.target.value)}>
        {groups.map((g) => (
          <optgroup key={g.id} label={i18n.category(g.id)}>
            {(g.id === selCat ? subs : subcategoriesOf(data.profile.categories, g.id)).map((s) => (
              <option key={s} value={`${g.id}|${s}`}>{i18n.sub(s)}</option>
            ))}
          </optgroup>
        ))}
      </select>
      <label className="field-label" htmlFor="fx-day">{t('fixed.day')}</label>
      <select className="field" id="fx-day" value={day} onChange={(e) => setDay(Number(e.target.value))}>
        {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
          <option key={d} value={d}>{t('fixed.every', { day: d })}</option>
        ))}
      </select>
      {error && <p className="error">{t(error)}</p>}
      <button className="btn btn-primary btn-block" style={{ marginTop: 16 }} onClick={() => void save()}>{t('common.save')}</button>
      <p className="note" style={{ marginTop: 12 }}>{t('fixed.editNote')}</p>
    </Sheet>
  );
}
