// «Ayuda e información»: cómo funciona la app en pocas líneas, instalarla en el iPhone, la
// versión y el proyecto. Sin atención al cliente ni servicios externos.
import { SubPage } from '../../components/SubPage';
import { Card } from '../../components/Display';
import { Icon } from '../../components/Icon';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../../i18n';

const TOPICS = ['start', 'add', 'fixed', 'budget', 'goals', 'savings', 'data'] as const;

export function HelpPage({ onClose }: { onClose: () => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  return (
    <SubPage title={t('help.title')} onClose={onClose}>
      <div className="stack">
        {TOPICS.map((k) => (
          <Card key={k} title={t(`help.${k}.title` as MessageKey)}>
            <p className="help-text">{i18n.rich(`help.${k}.text` as MessageKey)}</p>
          </Card>
        ))}
        <Card title={t('profile.installTitle')}>
          <ol className="steps">
            <li>{i18n.rich('profile.install1')}</li>
            <li>{i18n.rich('profile.install2')}</li>
            <li>{i18n.rich('profile.install3')}</li>
          </ol>
        </Card>
        <Card title={t('help.about')}>
          <p className="help-text">{t('help.aboutText')}</p>
          <p className="help-text num">{t('profile.version', { version: __APP_VERSION__ })}</p>
          <a className="btn btn-block" href="https://github.com/olgariart-app/finanzas" target="_blank" rel="noopener noreferrer">
            <Icon name="external-link" size={17} /> {t('help.project')}
          </a>
        </Card>
      </div>
    </SubPage>
  );
}
