// «Apariencia e idioma»: tema (claro, oscuro o automático), idioma, fondo y color de acento.
// Se aplican a toda la app y se guardan en este dispositivo.
import { LANGUAGES } from '../../../i18n';
import { AMBIENT_PRESETS, SEASONS, seasonOf, type SeasonalSetting } from '../../../platform/preferences';
import { Icon } from '../../components/Icon';
import { Segmented } from '../../components/Controls';
import { SubPage } from '../../components/SubPage';
import { useI18n, usePreferences } from '../../i18n';

export function AppearancePage({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const prefs = usePreferences();
  return (
    <SubPage title={t('profile.sectionLook')} onClose={onClose}>
      <div className="card">
        <p className="acc-label">{t('profile.theme')}</p>
        <div className="theme-picker theme-picker-3" role="radiogroup" aria-label={t('profile.theme')}>
          {(['light', 'dark', 'auto'] as const).map((th) => (
            <button key={th} role="radio" aria-checked={prefs.theme === th} className={`theme-option theme-${th}`} onClick={() => prefs.setTheme(th)}>
              <span className="theme-preview" aria-hidden="true">
                <i /><i /><i />
              </span>
              <span>{t(th === 'light' ? 'profile.light' : th === 'dark' ? 'profile.dark' : 'profile.auto')}</span>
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
                <i /><i /><i /><i />
              </span>
              <span>{t(`ambient.${a}`)}</span>
            </button>
          ))}
        </div>
        <p className="note ambient-note">{t('profile.accentAuto')}</p>
      </div>
      <div className="card seasonal-card">
        <button className="switch-row" role="switch" aria-checked={prefs.seasonal !== 'off'} onClick={() => prefs.setSeasonal(prefs.seasonal === 'off' ? 'auto' : 'off')}>
          <Icon name="sparkles" size={20} />
          <span>
            <b>{t('seasonal.title')}</b>
            <small>{t('seasonal.hint')}</small>
          </span>
          <i className="switch" data-on={prefs.seasonal !== 'off'} />
        </button>
        {prefs.seasonal !== 'off' && (
          <>
            <label className="field-label" htmlFor="season">{t('seasonal.which')}</label>
            <select className="field" id="season" value={prefs.seasonal} onChange={(e) => prefs.setSeasonal(e.target.value as SeasonalSetting)}>
              <option value="auto">{t('seasonal.auto', { season: t(`season.${seasonOf(new Date())}`) })}</option>
              {SEASONS.map((s) => (
                <option key={s} value={s}>{t(`season.${s}`)}</option>
              ))}
            </select>
            <button className="switch-row" role="switch" aria-checked={prefs.decorations} onClick={() => prefs.setDecorations(!prefs.decorations)}>
              <Icon name="gift" size={20} />
              <span>
                <b>{t('seasonal.decor')}</b>
                <small>{t('seasonal.decorHint')}</small>
              </span>
              <i className="switch" data-on={prefs.decorations} />
            </button>
            <p className="note">{t('seasonal.note')}</p>
          </>
        )}
      </div>
    </SubPage>
  );
}
