// Todos los movimientos con búsqueda y filtros combinables. Los filtros solo seleccionan qué se
// ve: no cambian los datos. Tocar un movimiento abre la edición de siempre (editar, borrar,
// deshacer).
import { useState } from 'react';
import { parseAmount } from '../../core/money';
import { filterTransactions, hasFilters, emptyFilter, lastMonth, listTotals, samePeriod, thisMonth, type PeriodFilter, type TxFilter } from '../../core/search';
import type { CategoryId, Transaction } from '../../core/types';
import type { LiveState } from '../../data';
import { Segmented } from '../components/Controls';
import { Card } from '../components/Display';
import { Icon } from '../components/Icon';
import { SubPage } from '../components/SubPage';
import { TransactionList } from '../components/TransactionList';
import { useI18n } from '../i18n';

type Props = { data: LiveState; now: Date; initial: TxFilter; onSelect: (t: Transaction) => void; onClose: () => void };

export function SearchPage({ data, now, initial, onSelect, onClose }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const S = data.profile.monthStartDay;
  const [f, setF] = useState<TxFilter>(initial);
  const [minText, setMinText] = useState(initial.min !== null ? String(initial.min / 100) : '');
  const [maxText, setMaxText] = useState(initial.max !== null ? String(initial.max / 100) : '');
  const [more, setMore] = useState(initial.categoryId !== null || initial.min !== null || initial.max !== null);
  const set = (patch: Partial<TxFilter>) => setF((x) => ({ ...x, ...patch }));

  const textOf = (x: Transaction) => `${i18n.description(x)} ${x.description} ${i18n.sub(x.subcategory)} ${x.subcategory} ${i18n.category(x.categoryId)}`;
  const results = filterTransactions(data.transactions, f, textOf, data.profile.monthStartDay);
  const totals = listTotals(results);

  const periods: { key: string; label: string; value: PeriodFilter }[] = [
    { key: 'm', label: t('search.thisMonth'), value: thisMonth(now, S) },
    { key: 'p', label: t('search.lastMonth'), value: lastMonth(now, S) },
    { key: 'y', label: t('search.thisYear'), value: { kind: 'year', year: now.getFullYear() } },
    { key: 'a', label: t('search.all'), value: { kind: 'all' } },
  ];
  // Un mes concreto (al venir desde Progreso) se muestra como una opción más.
  const p = f.period;
  if (!periods.some((x) => samePeriod(x.value, p)) && p.kind !== 'all') periods.unshift({ key: 'x', label: p.kind === 'month' ? i18n.monthYear(p.year, p.month) : String(p.year), value: p });

  const setType = (type: TxFilter['type']) => {
    const kind = i18n.categories.find((c) => c.id === f.categoryId)?.kind;
    const ok = f.categoryId === null || type === 'all' || type === kind;
    set({ type, ...(ok ? {} : { categoryId: null }) });
  };
  const categories: CategoryId[] = [...(f.type !== 'ingreso' ? i18n.expenseCategories.map((b) => b.id) : []), ...(f.type !== 'gasto' ? i18n.incomeCategories.map((b) => b.id) : [])];
  const setAmount = (which: 'min' | 'max', text: string) => {
    (which === 'min' ? setMinText : setMaxText)(text);
    set({ [which]: text.trim() ? parseAmount(text) : null });
  };
  const clear = () => {
    setF(emptyFilter(now, S));
    setMinText('');
    setMaxText('');
  };

  return (
    <SubPage title={t('search.title')} onClose={onClose}>
      <div className="stack">
        <div className="search-box">
          <Icon name="search" size={18} />
          <input
            className="field"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder={t('search.placeholder')}
            aria-label={t('search.placeholder')}
            value={f.text}
            onChange={(e) => set({ text: e.target.value })}
          />
          {f.text && (
            <button className="search-clear" aria-label={t('search.clearText')} onClick={() => set({ text: '' })}>
              <Icon name="x" size={16} />
            </button>
          )}
        </div>
        <div className="chips" role="group" aria-label={t('search.period')}>
          {periods.map((x) => (
            <button key={x.key} className="chip" aria-pressed={samePeriod(x.value, p)} onClick={() => set({ period: x.value })}>
              {x.label}
            </button>
          ))}
        </div>
        <Segmented
          label={t('search.type')}
          value={f.type}
          onChange={setType}
          options={[
            { value: 'all', label: t('search.typeAll') },
            { value: 'gasto', label: t('kpi.spent') },
            { value: 'ingreso', label: t('kpi.income') },
          ]}
        />
        <button className="more-toggle" aria-expanded={more} onClick={() => setMore((m) => !m)}>
          <Icon name="sliders" size={17} /> {t('search.more')}
          <Icon name="chevron-down" size={17} className={more ? 'flip' : ''} />
        </button>
        {more && (
          <div className="more-filters">
            <span className="field-label">{t('search.category')}</span>
            <div className="chips" role="group" aria-label={t('search.category')}>
              <button className="chip" aria-pressed={f.categoryId === null} onClick={() => set({ categoryId: null })}>
                {t('search.anyCategory')}
              </button>
              {categories.map((c) => (
                <button key={c} className="chip" aria-pressed={f.categoryId === c} onClick={() => set({ categoryId: c })}>
                  {i18n.category(c)}
                </button>
              ))}
            </div>
            <span className="field-label">{t('search.amount')}</span>
            <div className="amount-range">
              <input className="field" inputMode="decimal" autoComplete="off" placeholder={t('search.min')} aria-label={t('search.min')} value={minText} onChange={(e) => setAmount('min', e.target.value)} />
              <input className="field" inputMode="decimal" autoComplete="off" placeholder={t('search.max')} aria-label={t('search.max')} value={maxText} onChange={(e) => setAmount('max', e.target.value)} />
            </div>
          </div>
        )}

        <div className="results-head num">
          <b>{i18n.count('cal.count', results.length)}</b>
          {results.length > 0 && (
            <span>
              {totals.income > 0 && <span className="pos">{i18n.signedEuros(totals.income, 'ingreso')}</span>}
              {totals.out > 0 && <span>{i18n.signedEuros(totals.out, 'gasto')}</span>}
            </span>
          )}
        </div>
        <Card>
          {results.length ? (
            <TransactionList items={results} onSelect={onSelect} empty="" />
          ) : (
            <div className="empty-state">
              <p className="empty">{t('search.empty')}</p>
            </div>
          )}
        </Card>
        {hasFilters(f, now, S) && (
          <button className="btn btn-block" onClick={clear}>
            <Icon name="x" size={17} /> {t('search.clear')}
          </button>
        )}
      </div>
    </SubPage>
  );
}
