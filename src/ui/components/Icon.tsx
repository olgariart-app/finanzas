import { ICON_PATHS, type IconName } from './iconPaths';

type Props = { name: IconName; size?: number; className?: string; strokeWidth?: number };

/** Icono lineal con trazo uniforme. Hereda el color del texto. */
export function Icon({ name, size = 20, className, strokeWidth = 1.75 }: Props) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: ICON_PATHS[name] }}
    />
  );
}
