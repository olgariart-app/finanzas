// Icono de cada categoría: trazo neutro y un punto con su color.
import type { CategoryId } from '../../core/types';
import { CATEGORY_COLOR } from '../../styles/palette';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';

export const CATEGORY_ICON: Record<CategoryId, IconName> = {
  nec: 'house',
  oci: 'sparkles',
  for: 'graduation-cap',
  sal: 'heart-pulse',
  aho: 'piggy-bank',
  inv: 'trending-up',
  ing: 'wallet',
};

export function CategoryIcon({ id, size = 18 }: { id: CategoryId; size?: number }) {
  return (
    <span className="tx-icon">
      <Icon name={CATEGORY_ICON[id]} size={size} />
      <i className="dot" style={{ background: CATEGORY_COLOR[id] }} />
    </span>
  );
}
