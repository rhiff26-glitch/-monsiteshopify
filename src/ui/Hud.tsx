import { METALS, SECTIONS, WATCHES, type MetalId, type WatchId } from '../config';
import { Swatches } from './Swatches';

interface Props {
  section: number;
  metal: MetalId;
  onMetal: (id: MetalId) => void;
  watch: WatchId;
  onWatch: (id: WatchId) => void;
}

/** Interface fixe : nom, navigation, choix de la montre, ou du métal pour les bijoux. */
export function Hud({ section, metal, onMetal, watch, onWatch }: Props) {
  const jewel = ['bague', 'collier'].includes(SECTIONS[section].id);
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
      <div className="picker">
        {jewel ? (
          <Swatches name="metal" legend="Métal des bijoux" options={METALS} value={metal} onChange={onMetal} />
        ) : (
          <Swatches name="watch" legend="Modèle de montre" options={WATCHES} value={watch} onChange={onWatch} />
        )}
      </div>
    </div>
  );
}
