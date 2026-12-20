// Navegación entre pestañas con el #hash de la dirección (funciona en GitHub Pages).
import { useEffect, useState } from 'react';

export type Screen = 'home' | 'stats' | 'cal' | 'perfil';

export const ROUTES: Record<Screen, string> = { home: 'inicio', stats: 'progreso', cal: 'calendario', perfil: 'perfil' };
const byHash: Record<string, Screen> = { ...Object.fromEntries(Object.entries(ROUTES).map(([k, v]) => [v, k])), anadir: 'home' }; // #anadir: dirección antigua

const current = (): Screen => byHash[location.hash.slice(1)] ?? 'home';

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
