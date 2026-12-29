import { METALS, SECTIONS, type MetalId } from '../config';
import { Swatches } from './Swatches';

interface Props {
  section: number;
  metal: MetalId;
  onMetal: (id: MetalId) => void;
}

/** Interface fixe : nom, navigation, choix du métal. */
export function Hud({ section, metal, onMetal }: Props) {
  return (
    <div className="hud" style={{ color: SECTIONS[section].ink }}>
      <header>
        <a className="wordmark" href="#accueil">Jdkg</a>
        <nav aria-label="Pièces">
          {SECTIONS.map((s, i) =>
            s.nav ? (
              <a key={s.id} href={`#${s.id}`} aria-current={i === section ? 'true' : undefined}>
                {s.nav}
              </a>
            ) : null,
          )}
        </nav>
      </header>
      <div className="metal">
        <Swatches name="metal" legend="Métal des pièces" options={METALS} value={metal} onChange={onMetal} />
      </div>
    </div>
  );
}
