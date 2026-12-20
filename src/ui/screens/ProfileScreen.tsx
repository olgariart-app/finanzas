// Perfil: nombre, ingreso previsto, objetivo, apariencia, idioma, reparto, fijos,
// subcategorías propias, copias e instalación.
import { useEffect, useState } from 'react';
import { ALLOCATION_PRESETS, BUCKETS, INCOME_CATEGORY, allocationTotal } from '../../core/categories';
import { transactionsToCsv } from '../../core/csv';
import { parseAmount } from '../../core/money';
import { MAX_NAME } from '../../core/profile';
import type { BucketId, CategoryId } from '../../core/types';
import { LANGUAGES } from '../../i18n';
import { addCustomSubcategory, deleteAllTransactions, exportBackup, removeCustomSubcategory, resumeRecurring, stopRecurring, undoLastChange, updateProfile, type LiveState } from '../../data';
import { shareOrDownload } from '../../platform/files';
import { CATEGORY_COLOR } from '../../styles/palette';
import { Avatar } from '../components/Brand';
import { CategoryIcon } from '../components/CategoryIcon';
import { Segmented } from '../components/Controls';
import { Card, ScreenHeader } from '../components/Display';
import { Icon } from '../components/Icon';
import { ConfirmSheet } from '../components/Sheet';
import { useToast } from '../components/Feedback';
import { useI18n, usePreferences } from '../i18n';
import { ImportSheet } from './ImportSheet';

const MAX_PCT = 80;

export function ProfileScreen({ data }: { data: LiveState }) {
  const i18n = useI18n();
  const { t } = i18n;
  const prefs = usePreferences();
  const toast = useToast();
  const p = data.profile;
  const toInput = (cents: number) => String(cents / 100).replace('.', i18n.decimalSeparator);
  const [name, setName] = useState(p.name);
  const [income, setIncome] = useState(toInput(p.monthlyIncome));
  const [goal, setGoal] = useState(toInput(p.annualSavingsGoal));
  const [sheet, setSheet] = useState<'import' | 'reset' | null>(null);
  useEffect(() => setName(p.name), [p.name]);

  const saveMoney = async (field: 'monthlyIncome' | 'annualSavingsGoal', text: string) => {
    const v = parseAmount(text);
    if (v === null || v < 0) return toast(t('error.invalidAmount'));
    await updateProfile({ [field]: v });
    toast(t('common.saved'));
  };
  const setPct = (id: BucketId, v: number) => void updateProfile({ allocation: { ...p.allocation, [id]: v } });
  const total = allocationTotal(p.allocation);

  const exportFile = async () => {
    const b = await exportBackup();
    const r = await shareOrDownload(b.fileName, b.text);
    if (r !== 'cancelado') toast(t('profile.backupDone', { n: b.transactions }));
  };
  const exportCsv = async () => {
    const csv = transactionsToCsv(data.transactions, {
      headers: [t('csv.date'), t('csv.type'), t('csv.category'), t('csv.subcategory'), t('csv.description'), t('csv.amount')],
      type: (x) => t(`type.${x}`),
      category: i18n.category,
      subcategory: i18n.sub,
      decimalSeparator: i18n.decimalSeparator,
    });
    const r = await shareOrDownload('finanzas.csv', csv, 'text/csv');
    if (r !== 'cancelado') toast(t('profile.csvDone'));
  };
  const reset = async () => {
    await deleteAllTransactions();
    toast(t('profile.allDeleted'), { label: t('common.undo'), run: () => void undoLastChange() });
  };
  const rules = data.recurring.filter((r) => r.active);
  const stop = async (id: string) => {
    await stopRecurring(id);
    toast(t('fixed.stopped'), { label: t('common.undo'), run: () => void resumeRecurring(id) });
  };
  const customGroups = [...BUCKETS.map((b) => b.id), INCOME_CATEGORY.id]
    .map((id) => ({ id: id as CategoryId, items: p.customSubcategories[id as CategoryId] ?? [] }))
    .filter((g) => g.items.length);
  const removeSub = async (id: CategoryId, n: string) => {
    await removeCustomSubcategory(id, n);
    toast(t('profile.subsRemoved', { name: n }), { label: t('common.undo'), run: () => void addCustomSubcategory(id, n) });
  };

  return (
    <main className="screen">
      <ScreenHeader kicker={t('profile.kicker')} title={t('profile.title')} />
      <div className="stack">
        <Card>
          <div className="profile-row">
            <Avatar name={name} />
            <div style={{ flex: 1 }}>
              <label className="field-label" htmlFor="name" style={{ marginTop: 0 }}>{t('profile.name')}</label>
              <input className="field" id="name" placeholder={t('profile.namePlaceholder')} maxLength={MAX_NAME} value={name} onChange={(e) => { setName(e.target.value); void updateProfile({ name: e.target.value }); }} />
            </div>
          </div>
          <div className="field-pair">
            <div>
              <label className="field-label" htmlFor="income">{t('profile.monthlyIncome')}</label>
              <input className="field num" id="income" inputMode="decimal" value={income} onChange={(e) => setIncome(e.target.value)} onBlur={() => void saveMoney('monthlyIncome', income)} />
            </div>
            <div>
              <label className="field-label" htmlFor="goal">{t('profile.goal')}</label>
              <input className="field num" id="goal" inputMode="decimal" value={goal} onChange={(e) => setGoal(e.target.value)} onBlur={() => void saveMoney('annualSavingsGoal', goal)} />
            </div>
          </div>
        </Card>

        <Card title={t('profile.appearance')} subtitle={t('profile.appearanceSub')}>
          <div className="theme-picker" role="radiogroup" aria-label={t('profile.appearance')}>
            {(['light', 'dark'] as const).map((th) => (
              <button key={th} role="radio" aria-checked={prefs.theme === th} className={`theme-option theme-${th}`} onClick={() => prefs.setTheme(th)}>
                <span className="theme-preview" aria-hidden="true">
                  <i /><i /><i />
                </span>
                <span>{t(th === 'light' ? 'profile.light' : 'profile.dark')}</span>
              </button>
            ))}
          </div>
        </Card>

        <Card title={t('profile.language')} subtitle={t('profile.languageSub')}>
          <Segmented label={t('profile.language')} value={prefs.language} onChange={prefs.setLanguage} options={LANGUAGES.map((l) => ({ value: l.code, label: l.name }))} />
        </Card>

        <Card title={t('profile.allocTitle')} subtitle={t('profile.allocSub')}>
          {BUCKETS.map((b) => (
            <div className="slider" key={b.id}>
              <div>
                <div className="bar-row-head">
                  <b><i className="dot" style={{ background: CATEGORY_COLOR[b.id] }} />{i18n.category(b.id)}</b>
                </div>
                <div className="slider-control">
                  <div className="bar"><i style={{ width: `${(p.allocation[b.id] / MAX_PCT) * 100}%`, background: CATEGORY_COLOR[b.id] }} /></div>
                  <input type="range" id={`pct-${b.id}`} min={0} max={MAX_PCT} step={5} value={p.allocation[b.id]} aria-label={i18n.category(b.id)} onChange={(e) => setPct(b.id, Number(e.target.value))} />
                </div>
              </div>
              <output className="num" htmlFor={`pct-${b.id}`}>{i18n.percent(p.allocation[b.id] / 100)}</output>
            </div>
          ))}
          <div className="total-line num" style={total === 100 ? undefined : { color: 'var(--terracotta-text)' }}>
            <span>{t('profile.total')}</span>
            <span>{i18n.percent(total / 100)}{total === 100 ? '' : ` · ${t(total > 100 ? 'profile.over' : 'profile.under')}`}</span>
          </div>
          <div className="chips">
            <button className="chip" onClick={() => void updateProfile({ allocation: ALLOCATION_PRESETS.excel })}>40 · 20 · 10 · 10 · 10 · 10</button>
            <button className="chip" onClick={() => void updateProfile({ allocation: ALLOCATION_PRESETS.regla503020 })}>{t('profile.presetRule')}</button>
          </div>
        </Card>

        <Card title={t('profile.fixedTitle')} subtitle={rules.length ? t('profile.fixedActive') : t('profile.fixedEmpty')}>
          {rules.length > 0 && (
            <div className="tx-list">
              {rules.map((r) => (
                <div className="rule" key={r.id}>
                  <CategoryIcon id={r.categoryId} />
                  <span className="rule-text">
                    <b>{r.description || i18n.sub(r.subcategory)}</b>
                    <span className="num">
                      {i18n.signedEuros(r.amount, r.type)} · {t('profile.fixedEvery', { day: r.dayOfMonth })}
                    </span>
                  </span>
                  <button className="btn" onClick={() => void stop(r.id)}>{t('profile.fixedStop')}</button>
                </div>
              ))}
            </div>
          )}
        </Card>

        {customGroups.length > 0 && (
          <Card title={t('profile.subsTitle')} subtitle={t('profile.subsSub')}>
            {customGroups.map((g) => (
              <div key={g.id} className="sub-group">
                <p className="label">{i18n.category(g.id)}</p>
                <div className="chips">
                  {g.items.map((n) => (
                    <span key={n} className="chip chip-removable">
                      {n}
                      <button aria-label={t('profile.subsRemoveAria', { name: n })} onClick={() => void removeSub(g.id, n)}><Icon name="x" size={14} /></button>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </Card>
        )}

        <Card title={t('profile.dataTitle')} subtitle={data.lastBackupAt ? t('profile.dataLast', { date: i18n.longDate(data.lastBackupAt.slice(0, 10)) }) : t('profile.dataNone')}>
          <div className="btn-grid">
            <button className="btn" onClick={() => void exportFile()}><Icon name="share" size={18} /><span>{t('profile.export')}</span></button>
            <button className="btn" onClick={() => setSheet('import')}><Icon name="upload" size={18} /><span>{t('profile.restore')}</span></button>
            <button className="btn" onClick={() => void exportCsv()}><Icon name="sheet" size={18} /><span>{t('profile.csv')}</span></button>
            <button className="btn btn-danger" onClick={() => setSheet('reset')}><Icon name="trash-2" size={18} /><span>{t('profile.deleteAll')}</span></button>
          </div>
        </Card>

        <Card title={t('profile.installTitle')}>
          <ol className="steps">
            <li>{i18n.rich('profile.install1')}</li>
            <li>{i18n.rich('profile.install2')}</li>
            <li>{i18n.rich('profile.install3')}</li>
          </ol>
        </Card>
        <p className="version">{t('profile.version', { version: __APP_VERSION__ })}</p>
      </div>

      {sheet === 'import' && <ImportSheet onClose={() => setSheet(null)} />}
      {sheet === 'reset' && (
        <ConfirmSheet title={t('profile.resetTitle')} text={t('profile.resetText')} confirmLabel={t('profile.deleteAll')} onConfirm={() => void reset()} onClose={() => setSheet(null)} />
      )}
    </main>
  );
}
