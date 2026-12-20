import type { MessageKey } from '../../i18n';
import { ROUTES, type Screen } from '../hooks/useRoute';
import { useI18n } from '../i18n';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';

const TABS: { screen: Screen; label: MessageKey; icon: IconName }[] = [
  { screen: 'home', label: 'tab.home', icon: 'house' },
  { screen: 'stats', label: 'tab.stats', icon: 'chart-pie' },
  { screen: 'ahorro', label: 'tab.savings', icon: 'piggy-bank' },
  { screen: 'cal', label: 'tab.calendar', icon: 'calendar-days' },
  { screen: 'perfil', label: 'tab.profile', icon: 'user-round' },
];

export function TabBar({ current, onSelect }: { current: Screen; onSelect: (s: Screen) => void }) {
  const { t } = useI18n();
  return (
    <nav className="tabbar" aria-label={t('nav.sections')}>
      {TABS.map((tab) => (
        <a
          key={tab.screen}
          href={`#${ROUTES[tab.screen]}`}
          aria-current={tab.screen === current ? 'page' : undefined}
          onClick={(e) => {
            e.preventDefault();
            onSelect(tab.screen);
          }}
        >
          <Icon name={tab.icon} size={23} />
          <span className="tab-label">{t(tab.label)}</span>
        </a>
      ))}
    </nav>
  );
}
