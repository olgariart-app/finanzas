// Fecha actual; se actualiza al volver a la app (por si cambió el día).
import { useEffect, useState } from 'react';

export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const on = () => document.visibilityState === 'visible' && setNow(new Date());
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  return now;
}
