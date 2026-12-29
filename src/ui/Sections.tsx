import type { ReactNode } from 'react';
import { GEMS, SECTIONS, STORE_URL, WATCHES, type GemId, type WatchId, type WatchKind } from '../config';
import { Swatches } from './Swatches';

// Textes de la montre ouverte, dans l'ordre où les couches se détachent
const PARTS: Record<WatchKind, [string, string][]> = {
  strass: [
    ['La lunette', 'Dorée, sertie d’un tour de strass.'],
    ['Les aiguilles', 'Elles donnent votre heure locale.'],
    ['Le cadran', 'Chiffres romains sertis, date à trois heures.'],
    ['Le mouvement', 'À quartz, alimenté par une pile.'],
  ],
  chrono: [
    ['La lunette', 'Dorée, bord torsadé et repères noirs.'],
    ['Les aiguilles', 'Elles donnent votre heure locale.'],
    ['Le cadran', 'Grands chiffres carrés, trois compteurs.'],
    ['Le mouvement', 'À quartz, alimenté par une pile.'],
  ],
};

function Section({ index, children }: { index: number; children: ReactNode }) {
  const { id, ink } = SECTIONS[index];
  return (
    <section id={id} style={{ color: ink }}>
      <div className="panel">
        <div className="copy">{children}</div>
      </div>
    </section>
  );
}

/** Contenu qui défile. La hauteur de chaque section (styles.css) règle la durée de sa scène. */
export function Sections({ watch, gem, onGem }: { watch: WatchId; gem: GemId; onGem: (id: GemId) => void }) {
  return (
    <main>
      <Section index={0}>
        <h1>Bijoux et montres, vus de très près</h1>
        <p>Choisissez une montre, puis faites défiler pour l’ouvrir, changer la pierre d’une bague et longer un rang de perles.</p>
      </Section>

      <Section index={1}>
        <h2>Ce que cache un cadran</h2>
        <ol className="parts">
          {PARTS[WATCHES[watch].kind].map(([name, text]) => (
            <li key={name}>
              <strong>{name}</strong>
              <span>{text}</span>
            </li>
          ))}
        </ol>
      </Section>

      <Section index={2}>
        <h2>Une bague, quatre pierres</h2>
        <p>Six griffes tiennent la pierre au-dessus de l’anneau. La lumière entre aussi par-dessous.</p>
        <Swatches name="gem" legend="Pierre de la bague et du collier" options={GEMS} value={gem} onChange={onGem} />
      </Section>

      <Section index={3}>
        <h2>Un rang qui grandit vers le centre</h2>
        <p>Les perles gagnent en taille jusqu’au pendentif, taillé dans la même pierre que la bague.</p>
      </Section>

      <Section index={4}>
        <h2>Trois pièces, une vitrine</h2>
        <p>Le reste de la collection vous attend en boutique.</p>
        <a className="cta" href={STORE_URL}>Voir la boutique</a>
        <small>Pièces modélisées en 3D à titre d’illustration.</small>
      </Section>
    </main>
  );
}
