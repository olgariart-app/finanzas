// Ventana a pantalla completa que entra desde la derecha (opciones del perfil), con botón
// para volver. Se pinta en <body> para quedar por encima de las pestañas.
import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../i18n';
import { Icon } from './Icon';

export function SubPage({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="subpage" role="dialog" aria-modal="true" aria-label={title}>
      <header className="subpage-head">
        <button className="icon-btn" onClick={onClose} aria-label={t('common.back')}>
          <Icon name="chevron-left" />
        </button>
        <h2>{title}</h2>
      </header>
      <div className="subpage-body">{children}</div>
    </div>,
    document.body,
  );
}
