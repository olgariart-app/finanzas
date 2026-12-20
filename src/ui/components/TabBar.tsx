import { ROUTES, type Screen } from '../hooks/useRoute';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';

const TABS: { screen: Screen; label: string; icon: IconName }[] = [
  { screen: 'add', label: 'Añadir', icon: 'circle-plus' },
  { screen: 'stats', label: 'Progreso', icon: 'chart-pie' },
  { screen: 'cal', label: 'Calendario', icon: 'calendar-days' },
  { screen: 'perfil', label: 'Perfil', icon: 'user-round' },
];

export function TabBar({ current }: { current: Screen }) {
  return (
    <nav className="tabbar" aria-label="Secciones">
      {TABS.map((t) => (
        <a key={t.screen} href={`#${ROUTES[t.screen]}`} aria-current={t.screen === current ? 'page' : undefined}>
          <Icon name={t.icon} size={23} />
          {t.label}
        </a>
      ))}
    </nav>
  );
}
