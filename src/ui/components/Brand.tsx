// Logotipo floral discreto y avatar con la inicial.
import { Icon } from './Icon';
export function FloralMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="12" cy="6.6" rx="3.6" ry="5.2" fill="#CC8B72" transform={`rotate(${a} 12 12)`} />
      ))}
      <circle cx="12" cy="12" r="2.6" fill="#D8BC7B" />
    </svg>
  );
}

export function Avatar({ name, className = '' }: { name: string; className?: string }) {
  return (
    <span className={`avatar ${className}`} aria-hidden="true">
      {name.trim() ? name.trim()[0].toUpperCase() : <Icon name="user-round" size={18} />}
    </span>
  );
}
