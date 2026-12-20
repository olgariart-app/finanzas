// Pestañas principales y su dirección (#hash), que funciona en GitHub Pages.
import { useEffect, useState } from 'react';

export type Screen = 'home' | 'stats' | 'ahorro' | 'cal' | 'perfil';

/** Orden de las pestañas (también el del desplazamiento lateral). */
export const SCREENS: readonly Screen[] = ['home', 'stats', 'ahorro', 'cal', 'perfil'];

export const ROUTES: Record<Screen, string> = { home: 'inicio', stats: 'progreso', ahorro: 'ahorro', cal: 'calendario', perfil: 'perfil' };
const byHash: Record<string, Screen> = { ...Object.fromEntries(Object.entries(ROUTES).map(([k, v]) => [v, k])), anadir: 'home' }; // #anadir: dirección antigua

const current = (): Screen => byHash[location.hash.slice(1)] ?? 'home';

export function useRoute(): [Screen, (s: Screen) => void] {
  const [screen, setScreen] = useState<Screen>(current);
  useEffect(() => {
    const on = () => setScreen(current());
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  // Cambiar de pestaña sustituye la dirección en vez de añadir una entrada al historial:
  // «atrás» no recorre pestañas (y deslizar en el borde no salta a una pestaña anterior).
  const go = (s: Screen) => {
    if (location.hash.slice(1) !== ROUTES[s]) history.replaceState(history.state, '', `#${ROUTES[s]}`);
    setScreen(s);
  };
  return [screen, go];
}
