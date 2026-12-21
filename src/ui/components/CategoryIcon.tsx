// Icono de cada categoría: trazo neutro y un punto con su color (los de la persona o los de serie).
import type { CategoryId } from '../../core/types';
import { useI18n } from '../i18n';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';

export function CategoryIcon({ id, size = 18 }: { id: CategoryId; size?: number }) {
  const i18n = useI18n();
  return (
    <span className="tx-icon">
      <Icon name={i18n.categoryIcon(id) as IconName} size={size} />
      <i className="dot" style={{ background: i18n.categoryColor(id) }} />
    </span>
  );
}
