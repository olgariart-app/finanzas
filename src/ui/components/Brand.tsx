// Logotipo (hucha con moneda sobre azul verdoso, igual que el icono de la app) y avatar.
import { Icon } from './Icon';
import { ICON_PATHS } from './iconPaths';
import { COLORS } from '../../styles/palette';

export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <span className="brand-mark" style={{ width: size, height: size, borderRadius: size * 0.31 }} aria-hidden="true">
      <svg width={size * 0.66} height={size * 0.66} viewBox="0 -1.5 24 26" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <g dangerouslySetInnerHTML={{ __html: ICON_PATHS['piggy-bank'] }} />
        <circle cx="11" cy="0.4" r="2.6" fill={COLORS.yellow} stroke="none" />
      </svg>
    </span>
  );
}

export function Avatar({ name, className = '' }: { name: string; className?: string }) {
  return (
    <span className={`avatar ${className}`} aria-hidden="true">
      {name.trim() ? name.trim()[0].toUpperCase() : <Icon name="user-round" size={18} />}
    </span>
  );
}
