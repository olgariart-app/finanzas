// «Apariencia e idioma»: tema (claro, oscuro o automático), idioma, fondo y color de acento.
// Se aplican a toda la app y se guardan en este dispositivo.
import { LANGUAGES } from '../../../i18n';
import { ACCENTS, AMBIENT_PRESETS } from '../../../platform/preferences';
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
        <p className="acc-label">{t('profile.accent')}</p>
        <div className="accent-picker" role="radiogroup" aria-label={t('profile.accent')}>
          {ACCENTS.map((a) => (
            <button key={a} role="radio" aria-checked={prefs.accent === a} className={`accent-option accent-${a}`} onClick={() => prefs.setAccent(a)}>
              <i aria-hidden="true" />
              <span>{t(`accent.${a}`)}</span>
            </button>
          ))}
        </div>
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
  );
}
