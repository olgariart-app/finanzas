// Botón + de Inicio. Aparece con un fundido al volver a Inicio y, al cambiar de pestaña, se va
// deslizándose hacia la derecha mientras se desvanece (sigue montado lo que dura la salida).
// Al abrir un panel (añadir o editar) desaparece sin animación: el panel ya lo tapa.
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';

const LEAVE_MS = 260;

export function Fab({ onHome, blocked, label, onClick }: { onHome: boolean; blocked: boolean; label: string; onClick: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const [mounted, setMounted] = useState(onHome);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    clearTimeout(timer.current);
    if (onHome) {
      setLeaving(false);
      setMounted(true);
    } else if (mounted) {
      setLeaving(true);
      timer.current = setTimeout(() => {
        setMounted(false);
        setLeaving(false);
      }, LEAVE_MS);
    }
    return () => clearTimeout(timer.current);
  }, [onHome]);
  if (!mounted || blocked) return null;
  return (
    <button className={`fab${leaving ? ' is-leaving' : ''}`} aria-label={label} aria-hidden={leaving || undefined} tabIndex={leaving ? -1 : undefined} onClick={onClick}>
      <Icon name="plus" size={30} strokeWidth={2.2} />
    </button>
  );
}
