// Hoja que sube desde abajo (editar, confirmar, importar).
import { useEffect, type ReactNode } from 'react';

type Props = { title: string; subtitle?: string; onClose: () => void; children: ReactNode };

export function Sheet({ title, subtitle, onClose, children }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {subtitle && <p className="card-sub">{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}

type ConfirmProps = { title: string; text: string; confirmLabel: string; onConfirm: () => void; onClose: () => void };

/** Confirmación para acciones que borran o sustituyen datos. */
export function ConfirmSheet({ title, text, confirmLabel, onConfirm, onClose }: ConfirmProps) {
  return (
    <Sheet title={title} subtitle={text} onClose={onClose}>
      <div className="sheet-actions">
        <button className="btn" onClick={onClose}>
          Cancelar
        </button>
        <button
          className="btn btn-primary"
          onClick={() => {
            onClose();
            onConfirm();
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </Sheet>
  );
}
