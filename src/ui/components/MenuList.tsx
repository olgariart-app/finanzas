// Lista de opciones con icono, título, descripción y flecha; cada una abre una ventana.
import { Icon } from './Icon';
import type { IconName } from './iconPaths';

export type MenuItem = { id: string; icon: IconName; title: string; summary?: string };

export function MenuList({ items, onOpen, label }: { items: MenuItem[]; onOpen: (id: string) => void; label?: string }) {
  return (
    <nav className="menu card" aria-label={label}>
      {items.map((it) => (
        <button key={it.id} className="menu-row" onClick={() => onOpen(it.id)}>
          <span className="acc-icon">
            <Icon name={it.icon} size={20} />
          </span>
          <span className="acc-text">
            <b>{it.title}</b>
            {it.summary && <small>{it.summary}</small>}
          </span>
          <Icon name="chevron-right" size={20} className="menu-chevron" />
        </button>
      ))}
    </nav>
  );
}
