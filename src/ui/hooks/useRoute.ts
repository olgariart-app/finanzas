// Navegación entre pestañas con el #hash de la dirección (funciona en GitHub Pages).
import { useEffect, useState } from 'react';

export type Screen = 'add' | 'stats' | 'cal' | 'perfil';

export const ROUTES: Record<Screen, string> = { add: 'anadir', stats: 'progreso', cal: 'calendario', perfil: 'perfil' };
const byHash = Object.fromEntries(Object.entries(ROUTES).map(([k, v]) => [v, k])) as Record<string, Screen>;

const current = (): Screen => byHash[location.hash.slice(1)] ?? 'add';

export function useRoute(): [Screen, (s: Screen) => void] {
  const [screen, setScreen] = useState<Screen>(current);
  useEffect(() => {
    const on = () => {
      setScreen(current());
      window.scrollTo(0, 0);
    };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return [screen, (s) => (location.hash = ROUTES[s])];
}
