// «Reparto del presupuesto»: porcentaje de los ingresos para cada categoría de gasto, total y
// los dos modelos con su explicación. Control, barra, porcentaje y total se mueven a la vez.
import { useEffect, useRef, useState } from 'react';
import { ALLOCATION_PRESETS, allocationTotal, presetFor } from '../../../core/categories';
import type { Allocation, CategoryId } from '../../../core/types';
import { updateProfile, type LiveState } from '../../../data';
import { Icon } from '../../components/Icon';
import { SubPage } from '../../components/SubPage';
import { useI18n } from '../../i18n';

const MAX_PCT = 80;

export function BudgetPage({ data, onClose }: { data: LiveState; onClose: () => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const p = data.profile;
  // Se pinta el valor local al instante y se guarda detrás; mientras hay guardados en curso no
  // se pisa con lo leído de la base de datos (decisión 36).
  const [alloc, setAlloc] = useState<Allocation>(p.allocation);
  const saving = useRef(0);
  useEffect(() => {
    if (saving.current === 0) setAlloc(p.allocation);
  }, [p.allocation]);
  const saveAlloc = (next: Allocation) => {
    setAlloc(next);
    saving.current++;
    void updateProfile({ allocation: next }).finally(() => saving.current--);
  };
  const setPct = (id: CategoryId, v: number) => saveAlloc({ ...alloc, [id]: v });
  const total = allocationTotal(alloc, p.categories);
  const state = total === 100 ? 'ok' : total > 100 ? 'over' : 'under';
  const isPreset = (x: Allocation) => i18n.expenseCategories.every((c) => (alloc[c.id] ?? 0) === (x[c.id] ?? 0));
  const presets = [
    { id: 'excel', label: '40 · 20 · 10 · 10 · 10 · 10', value: presetFor(p.categories, ALLOCATION_PRESETS.excel) },
    { id: 'regla503020', label: t('profile.presetRule'), value: presetFor(p.categories, ALLOCATION_PRESETS.regla503020) },
  ] as const;

  return (
    <SubPage title={t('profile.allocTitle')} onClose={onClose}>
      <div className="stack">
        <div className="card">
          <p className="card-sub" style={{ marginTop: 0, marginBottom: 12 }}>{t('budget.intro')}</p>
          {i18n.expenseCategories.map((b) => {
            const v = alloc[b.id] ?? 0;
            return (
              <div className="slider" key={b.id}>
                <div>
                  <div className="bar-row-head">
                    <b><i className="dot" style={{ background: i18n.categoryColor(b.id) }} />{i18n.category(b.id)}</b>
                  </div>
                  <div className="slider-control">
                    <div className="bar"><i style={{ width: `${(Math.min(v, MAX_PCT) / MAX_PCT) * 100}%`, background: i18n.categoryColor(b.id) }} /></div>
                    <input type="range" id={`pct-${b.id}`} min={0} max={MAX_PCT} step={5} value={Math.min(v, MAX_PCT)} aria-label={i18n.category(b.id)} onChange={(e) => setPct(b.id, Number(e.target.value))} />
                  </div>
                </div>
                <output className="num" htmlFor={`pct-${b.id}`}>{i18n.percent(v / 100)}</output>
              </div>
            );
          })}
          <div className={`total-line num total-${state}`}>
            <span>
              <Icon name={state === 'ok' ? 'circle-check' : 'circle-alert'} size={17} /> {t('profile.total')}
            </span>
            <span>
              {i18n.percent(total / 100)}
              {state !== 'ok' && ` · ${t(state === 'over' ? 'profile.over' : 'profile.under')}`}
            </span>
          </div>
          <div className="total-meter" aria-hidden="true">
            <i style={{ width: `${Math.min(100, total)}%` }} className={`total-${state}`} />
          </div>
        </div>
        <h2 className="section-title">{t('budget.models')}</h2>
        {presets.map((x) => (
          <div key={x.id} className="card preset-card">
            <div className="card-head-row">
              <h3 className="card-title">{t(`budget.model.${x.id}`)}</h3>
              <button className="btn btn-small" aria-pressed={isPreset(x.value)} onClick={() => saveAlloc(x.value)}>
                {isPreset(x.value) ? <><Icon name="check" size={15} /> {t('budget.applied')}</> : t('budget.apply')}
              </button>
            </div>
            <p className="preset-split num">{x.label}</p>
            <p className="preset-text">{t(`budget.model.${x.id}.how`)}</p>
            <p className="preset-text"><b>{t('budget.forWho')}</b> {t(`budget.model.${x.id}.who`)}</p>
            <p className="preset-text"><b>{t('budget.why')}</b> {t(`budget.model.${x.id}.why`)}</p>
          </div>
        ))}
      </div>
    </SubPage>
  );
}
