// Hoja que sube desde abajo (añadir, editar, confirmar, importar), con botón X para cerrar.
import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../i18n';
import { Icon } from './Icon';

type Props = { title: string; subtitle?: string; onClose: () => void; children: ReactNode };

export function Sheet({ title, subtitle, onClose, children }: Props) {
  const { t } = useI18n();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);
  // Se pinta directamente en <body>: así queda por encima de la barra de pestañas aunque se
  // abra desde dentro de una pestaña (cada pestaña es una capa propia).
  return createPortal(
    <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <header className="sheet-head">
          <h2>{title}</h2>
          <button className="sheet-close" onClick={onClose} aria-label={t('common.close')}>
            <Icon name="x" size={20} strokeWidth={2} />
          </button>
        </header>
        {subtitle && <p className="card-sub">{subtitle}</p>}
        {children}
      </div>
    </div>,
    document.body,
  );
}

type ConfirmProps = { title: string; text: string; confirmLabel: string; onConfirm: () => void; onClose: () => void };

/** Confirmación para acciones que borran o sustituyen datos. */
export function ConfirmSheet({ title, text, confirmLabel, onConfirm, onClose }: ConfirmProps) {
  const { t } = useI18n();
  return (
    <Sheet title={title} subtitle={text} onClose={onClose}>
      <div className="sheet-actions">
        <button className="btn" onClick={onClose}>
          {t('common.cancel')}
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
