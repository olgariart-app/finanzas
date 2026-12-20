// Logotipo (el mismo dibujo que el icono de la app: public/icons/logo.svg) y avatar.
import { Icon } from './Icon';

export function BrandMark({ size = 34 }: { size?: number }) {
  return <img className="brand-mark" src="icons/logo.svg" width={size} height={size} alt="" aria-hidden="true" />;
}

export function Avatar({ name, className = '' }: { name: string; className?: string }) {
  return (
    <span className={`avatar ${className}`} aria-hidden="true">
      {name.trim() ? name.trim()[0].toUpperCase() : <Icon name="user-round" size={18} />}
    </span>
  );
}
