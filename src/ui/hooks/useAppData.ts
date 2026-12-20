// Datos de la app para la interfaz: se cargan al abrir y se actualizan solos.
import { useEffect, useState } from 'react';
import { initDatabase, watchAppData, type LiveState } from '../../data';

export type AppDataState = { status: 'cargando' } | { status: 'error'; error: string } | { status: 'listo'; data: LiveState };

export function useAppData(): AppDataState {
  const [state, setState] = useState<AppDataState>({ status: 'cargando' });
  useEffect(() => {
    let unsubscribe = () => {};
    let cancelled = false;
    initDatabase()
      .then(() => {
        if (cancelled) return;
        unsubscribe = watchAppData(
          (data) => setState({ status: 'listo', data }),
          (e) => setState({ status: 'error', error: String(e) }),
        );
      })
      .catch((e) => setState({ status: 'error', error: String(e) }));
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);
  return state;
}
