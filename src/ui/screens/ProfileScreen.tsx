// Perfil, organizado en secciones desplegables: perfil, apariencia e idioma, reparto del
// presupuesto, fijos, subcategorías propias, datos e instalación.
import { useEffect, useState } from 'react';
import { ALLOCATION_PRESETS, BUCKETS, INCOME_CATEGORY, allocationTotal } from '../../core/categories';
import { transactionsToCsv } from '../../core/csv';
import { MAX_NAME } from '../../core/profile';
import type { BucketId, CategoryId } from '../../core/types';
import { LANGUAGES } from '../../i18n';
import { addCustomSubcategory, deleteAllTransactions, exportBackup, removeCustomSubcategory, resumeRecurring, stopRecurring, undoLastChange, updateProfile, type LiveState } from '../../data';
import { shareOrDownload } from '../../platform/files';
import { AMBIENT_PRESETS } from '../../platform/preferences';
import { CATEGORY_COLOR } from '../../styles/palette';
import { Accordion } from '../components/Accordion';
import { Avatar } from '../components/Brand';
import { CategoryIcon } from '../components/CategoryIcon';
import { Segmented } from '../components/Controls';
import { ScreenHeader } from '../components/Display';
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
  const [name, setName] = useState(p.name);
  const [sheet, setSheet] = useState<'import' | 'reset' | null>(null);
  useEffect(() => setName(p.name), [p.name]);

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
      <div className="acc-list">
        <Accordion icon="user-round" title={t('profile.sectionProfile')} summary={name.trim() || t('profile.sectionProfileSub')}>
          <div className="profile-row">
            <Avatar name={name} />
            <div style={{ flex: 1 }}>
              <label className="field-label" htmlFor="name" style={{ marginTop: 0 }}>{t('profile.name')}</label>
              <input className="field" id="name" placeholder={t('profile.namePlaceholder')} maxLength={MAX_NAME} value={name} onChange={(e) => { setName(e.target.value); void updateProfile({ name: e.target.value }); }} />
            </div>
          </div>
        </Accordion>

        <Accordion icon="palette" title={t('profile.sectionLook')} summary={t('profile.sectionLookSub')}>
          <p className="acc-label">{t('profile.theme')}</p>
          <div className="theme-picker" role="radiogroup" aria-label={t('profile.theme')}>
            {(['light', 'dark'] as const).map((th) => (
              <button key={th} role="radio" aria-checked={prefs.theme === th} className={`theme-option theme-${th}`} onClick={() => prefs.setTheme(th)}>
                <span className="theme-preview" aria-hidden="true">
                  <i /><i /><i />
                </span>
                <span>{t(th === 'light' ? 'profile.light' : 'profile.dark')}</span>
              </button>
            ))}
          </div>
          <p className="acc-label">{t('profile.language')}</p>
          <Segmented label={t('profile.language')} value={prefs.language} onChange={prefs.setLanguage} options={LANGUAGES.map((l) => ({ value: l.code, label: l.name }))} />
          <p className="acc-label">{t('profile.background')}</p>
          <div className="ambient-picker" role="radiogroup" aria-label={t('profile.background')}>
            {AMBIENT_PRESETS.map((a) => (
              <button key={a} role="radio" aria-checked={prefs.ambient === a} className={`ambient-option ambient-${a}`} onClick={() => prefs.setAmbient(a)}>
                <span className="ambient-swatch" aria-hidden="true">
                  <i /><i /><i />
                </span>
                <span>{t(`ambient.${a}`)}</span>
              </button>
            ))}
          </div>
        </Accordion>

        <Accordion icon="chart-pie" title={t('profile.allocTitle')} summary={t('profile.sectionBudgetSub')}>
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
        </Accordion>

        <Accordion icon="repeat" title={t('profile.fixedTitle')} summary={t('profile.sectionFixedSub')}>
          {rules.length > 0 ? (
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
          ) : (
            <p className="muted acc-text-block">{t('profile.fixedEmpty')}</p>
          )}
        </Accordion>

        <Accordion icon="tag" title={t('profile.subsTitle')} summary={t('profile.sectionSubsSub')}>
          {customGroups.length > 0 ? (
            customGroups.map((g) => (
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
            ))
          ) : (
            <p className="muted acc-text-block">{t('profile.subsEmpty')}</p>
          )}
        </Accordion>

        <Accordion icon="database" title={t('profile.dataTitle')} summary={t('profile.sectionDataSub')}>
          <p className="muted acc-text-block">{data.lastBackupAt ? t('profile.dataLast', { date: i18n.longDate(data.lastBackupAt.slice(0, 10)) }) : t('profile.dataNone')}</p>
          <div className="btn-grid">
            <button className="btn" onClick={() => void exportFile()}><Icon name="share" size={18} /><span>{t('profile.export')}</span></button>
            <button className="btn" onClick={() => setSheet('import')}><Icon name="upload" size={18} /><span>{t('profile.restore')}</span></button>
            <button className="btn" onClick={() => void exportCsv()}><Icon name="sheet" size={18} /><span>{t('profile.csv')}</span></button>
            <button className="btn btn-danger" onClick={() => setSheet('reset')}><Icon name="trash-2" size={18} /><span>{t('profile.deleteAll')}</span></button>
          </div>
        </Accordion>

        <Accordion icon="smartphone" title={t('profile.installTitle')} summary={t('profile.sectionInstallSub')}>
          <ol className="steps">
            <li>{i18n.rich('profile.install1')}</li>
            <li>{i18n.rich('profile.install2')}</li>
            <li>{i18n.rich('profile.install3')}</li>
          </ol>
        </Accordion>
        <p className="version">{t('profile.version', { version: __APP_VERSION__ })}</p>
      </div>

      {sheet === 'import' && <ImportSheet onClose={() => setSheet(null)} />}
      {sheet === 'reset' && (
        <ConfirmSheet title={t('profile.resetTitle')} text={t('profile.resetText')} confirmLabel={t('profile.deleteAll')} onConfirm={() => void reset()} onClose={() => setSheet(null)} />
      )}
    </main>
  );
}
