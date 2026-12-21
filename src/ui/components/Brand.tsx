// Logotipo (el mismo dibujo que el icono de la app: public/icons/logo.png) y avatar.
import { Icon } from './Icon';

export function BrandMark({ size = 34 }: { size?: number }) {
  return <img className="brand-mark" src="icons/logo.png" width={size} height={size} alt="" aria-hidden="true" />;
}

/** Iniciales de un nombre (hasta dos letras). */
export const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toLocaleUpperCase())
    .join('');

/** Foto de perfil o, si no hay, las iniciales del nombre (o un icono si no hay nombre). */
export function Avatar({ name, src = null, className = '' }: { name: string; src?: string | null; className?: string }) {
  const initials = initialsOf(name);
  return (
    <span className={`avatar ${className}`} aria-hidden="true">
      {src ? <img src={src} alt="" /> : initials ? initials : <Icon name="user-round" size={18} />}
    </span>
  );
}
