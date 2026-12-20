// Sección desplegable: título, icono, descripción breve y flecha. Se abre y cierra con una
// animación suave (sin animación con «reducir movimiento»).
import { useId, useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';

type Props = { icon: IconName; title: string; summary?: string; defaultOpen?: boolean; children: ReactNode };

export function Accordion({ icon, title, summary, defaultOpen = false, children }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <section className={`acc ${open ? 'is-open' : ''}`}>
      <button className="acc-head" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <span className="acc-icon">
          <Icon name={icon} size={20} />
        </span>
        <span className="acc-text">
          <b>{title}</b>
          {summary && <small>{summary}</small>}
        </span>
        <Icon name="chevron-down" size={20} className="acc-chevron" />
      </button>
      <div className="acc-body" id={id} role="region" aria-label={title} inert={!open}>
        <div className="acc-inner">{children}</div>
      </div>
    </section>
  );
}
