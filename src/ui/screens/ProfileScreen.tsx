// Perfil: una lista de opciones; cada una abre su propia ventana (perfil, apariencia e
// idioma, reparto del presupuesto, datos e instalación).
import { useEffect, useRef, useState } from 'react';
import { ALLOCATION_PRESETS, BUCKETS, allocationTotal } from '../../core/categories';
import { transactionsToCsv } from '../../core/csv';
import { MAX_NAME } from '../../core/profile';
import { parseAmount } from '../../core/money';
import type { BucketId } from '../../core/types';
import { LANGUAGES } from '../../i18n';
import { deleteAllTransactions, exportBackup, setSavingsBalance, undoLastChange, updateProfile, type LiveState } from '../../data';
import { shareOrDownload } from '../../platform/files';
import { AMBIENT_PRESETS } from '../../platform/preferences';
import { CATEGORY_COLOR } from '../../styles/palette';
import { MenuList } from '../components/MenuList';
import { SubPage } from '../components/SubPage';
import { Avatar } from '../components/Brand';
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
  const [page, setPage] = useState<string | null>(null);
  useEffect(() => setName(p.name), [p.name]);

  // Reparto: la pantalla pinta el valor local al instante (control, barra, porcentaje y total a
  // la vez) y lo guarda detrás. Mientras haya guardados en curso no se pisa con lo leído de la
  // base de datos, que llegaría con un instante de retraso.
  const [alloc, setAlloc] = useState(p.allocation);
  const saving = useRef(0);
  useEffect(() => {
    if (saving.current === 0) setAlloc(p.allocation);
  }, [p.allocation]);
  const saveAlloc = (next: typeof alloc) => {
    setAlloc(next);
    saving.current++;
    void updateProfile({ allocation: next }).finally(() => saving.current--);
  };
  const setPct = (id: BucketId, v: number) => saveAlloc({ ...alloc, [id]: v });
  const total = allocationTotal(alloc);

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
  return (
    <main className="screen">
      <ScreenHeader kicker={t('profile.kicker')} title={t('profile.title')} />
      <MenuList
        onOpen={setPage}
        items={[
          { id: 'profile', icon: 'user-round', title: t('profile.sectionProfile'), summary: name.trim() || t('profile.sectionProfileSub') },
          { id: 'savings', icon: 'piggy-bank', title: t('profile.savingsTitle'), summary: p.savingsBalance !== null ? i18n.euros(p.savingsBalance) : t('profile.savingsSub') },
          { id: 'look', icon: 'palette', title: t('profile.sectionLook'), summary: t('profile.sectionLookSub') },
          { id: 'budget', icon: 'chart-pie', title: t('profile.allocTitle'), summary: t('profile.sectionBudgetSub') },
          { id: 'data', icon: 'database', title: t('profile.dataTitle'), summary: t('profile.sectionDataSub') },
          { id: 'install', icon: 'smartphone', title: t('profile.installTitle'), summary: t('profile.sectionInstallSub') },
        ]}
      />
      <p className="version">{t('profile.version', { version: __APP_VERSION__ })}</p>

      {page === 'profile' && (
        <SubPage title={t('profile.sectionProfile')} onClose={() => setPage(null)}>
          <div className="card">
          <div className="profile-row">
            <Avatar name={name} />
            <div style={{ flex: 1 }}>
              <label className="field-label" htmlFor="name" style={{ marginTop: 0 }}>{t('profile.name')}</label>
              <input className="field" id="name" placeholder={t('profile.namePlaceholder')} maxLength={MAX_NAME} value={name} onChange={(e) => { setName(e.target.value); void updateProfile({ name: e.target.value }); }} />
            </div>
          </div>
          </div>
        </SubPage>
      )}
      {page === 'savings' && <SavingsPage current={p.savingsBalance} date={p.savingsBalanceDate} onClose={() => setPage(null)} />}
      {page === 'look' && (
        <SubPage title={t('profile.sectionLook')} onClose={() => setPage(null)}>
          <div className="card">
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
          </div>
        </SubPage>
      )}
      {page === 'budget' && (
        <SubPage title={t('profile.allocTitle')} onClose={() => setPage(null)}>
          <div className="card">
          {BUCKETS.map((b) => (
            <div className="slider" key={b.id}>
              <div>
                <div className="bar-row-head">
                  <b><i className="dot" style={{ background: CATEGORY_COLOR[b.id] }} />{i18n.category(b.id)}</b>
                </div>
                <div className="slider-control">
                  <div className="bar"><i style={{ width: `${(alloc[b.id] / MAX_PCT) * 100}%`, background: CATEGORY_COLOR[b.id] }} /></div>
                  <input type="range" id={`pct-${b.id}`} min={0} max={MAX_PCT} step={5} value={alloc[b.id]} aria-label={i18n.category(b.id)} onChange={(e) => setPct(b.id, Number(e.target.value))} />
                </div>
              </div>
              <output className="num" htmlFor={`pct-${b.id}`}>{i18n.percent(alloc[b.id] / 100)}</output>
            </div>
          ))}
          <div className="total-line num" style={total === 100 ? undefined : { color: 'var(--terracotta-text)' }}>
            <span>{t('profile.total')}</span>
            <span>{i18n.percent(total / 100)}{total === 100 ? '' : ` · ${t(total > 100 ? 'profile.over' : 'profile.under')}`}</span>
          </div>
          <div className="chips">
            <button className="chip" onClick={() => saveAlloc(ALLOCATION_PRESETS.excel)}>40 · 20 · 10 · 10 · 10 · 10</button>
            <button className="chip" onClick={() => saveAlloc(ALLOCATION_PRESETS.regla503020)}>{t('profile.presetRule')}</button>
          </div>
          </div>
        </SubPage>
      )}
      {page === 'data' && (
        <SubPage title={t('profile.dataTitle')} onClose={() => setPage(null)}>
          <div className="card">
          <p className="muted acc-text-block">{data.lastBackupAt ? t('profile.dataLast', { date: i18n.longDate(data.lastBackupAt.slice(0, 10)) }) : t('profile.dataNone')}</p>
          <div className="btn-grid">
            <button className="btn" onClick={() => void exportFile()}><Icon name="share" size={18} /><span>{t('profile.export')}</span></button>
            <button className="btn" onClick={() => setSheet('import')}><Icon name="upload" size={18} /><span>{t('profile.restore')}</span></button>
            <button className="btn" onClick={() => void exportCsv()}><Icon name="sheet" size={18} /><span>{t('profile.csv')}</span></button>
            <button className="btn btn-danger" onClick={() => setSheet('reset')}><Icon name="trash-2" size={18} /><span>{t('profile.deleteAll')}</span></button>
          </div>
          </div>
        </SubPage>
      )}
      {page === 'install' && (
        <SubPage title={t('profile.installTitle')} onClose={() => setPage(null)}>
          <div className="card">
          <ol className="steps">
            <li>{i18n.rich('profile.install1')}</li>
            <li>{i18n.rich('profile.install2')}</li>
            <li>{i18n.rich('profile.install3')}</li>
          </ol>
          </div>
        </SubPage>
      )}
      {sheet === 'import' && <ImportSheet onClose={() => setSheet(null)} />}
      {sheet === 'reset' && (
        <ConfirmSheet title={t('profile.resetTitle')} text={t('profile.resetText')} confirmLabel={t('profile.deleteAll')} onConfirm={() => void reset()} onClose={() => setSheet(null)} />
      )}
    </main>
  );
}

/** Ahorro total opcional: se escribe a mano y solo es informativo. */
function SavingsPage({ current, date, onClose }: { current: number | null; date: string | null; onClose: () => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const toText = (c: number | null) => (c === null ? '' : String(c / 100).replace('.', i18n.decimalSeparator));
  const [text, setText] = useState(toText(current));
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    const value = text.trim() ? parseAmount(text) : null;
    if (text.trim() && value === null) return setError(t('error.savingsInvalid'));
    const r = await setSavingsBalance(value);
    if (!r.ok) return setError(t(`error.${r.error}`));
    setError(null);
    toast(value === null ? t('profile.savingsRemoved') : t('common.saved'));
  };
  const remove = async () => {
    const previous = current;
    await setSavingsBalance(null);
    setText('');
    toast(t('profile.savingsRemoved'), { label: t('common.undo'), run: () => void setSavingsBalance(previous).then(() => setText(toText(previous))) });
  };
  return (
    <SubPage title={t('profile.savingsTitle')} onClose={onClose}>
      <div className="card">
        <label className="field-label" htmlFor="savings-balance" style={{ marginTop: 0 }}>{t('profile.savingsLabel')}</label>
        <input className="field num" id="savings-balance" inputMode="decimal" autoComplete="off" placeholder="0" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void save()} />
        {error && <p className="error">{error}</p>}
        {date && current !== null && <p className="card-sub">{t('profile.savingsUpdated', { date: i18n.fullDate(date) })}</p>}
        <p className="card-sub">{t('profile.savingsHint')}</p>
        <div className="btn-row" style={{ marginTop: 16 }}>
          {current !== null && (
            <button className="btn" onClick={() => void remove()}>
              {t('profile.savingsRemove')}
            </button>
          )}
          <button className="btn btn-primary" onClick={() => void save()}>
            {t('common.save')}
          </button>
        </div>
      </div>
    </SubPage>
  );
}
