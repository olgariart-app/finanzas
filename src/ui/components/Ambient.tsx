// Fondo ambiental: halos de color muy difuminados repartidos por toda la pantalla (arriba,
// laterales y abajo) que se desplazan muy despacio. Solo decoran el fondo: no reciben toques
// ni afectan al desplazamiento. Con «reducir movimiento» se quedan quietos (ver base.css).
import type { Screen } from '../hooks/useRoute';

const HALOS = ['a', 'b', 'c', 'd', 'e', 'f'] as const;

export function Ambient({ screen }: { screen: Screen }) {
  return (
    <div className="ambient" data-screen={screen} aria-hidden="true">
      {HALOS.map((h) => (
        <span key={h} className={`halo halo-${h}`} />
      ))}
    </div>
  );
}
