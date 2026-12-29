import { COLORS, GEMS, METALS, SECTIONS, type GemId, type MetalId } from '../config';

interface Props {
  section: number;
  metal: MetalId;
  gem: GemId;
}

const PEARLS = Array.from({ length: 29 }, (_, i) => {
  const t = (i / 28) * 2 - 1; // -1 à 1, 0 = perle centrale
  return { x: 100 + Math.sin(t * 2.95) * 62, y: 92 + Math.cos(t * 2.95) * 62, r: 8.5 - Math.abs(t) * 3.4 };
});

function Watch() {
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  return (
    <g>
      <path d="M72 62 78 4h44l6 58M72 138l6 58h44l6-58" fill={COLORS.strap} />
      <circle cx="100" cy="100" r="52" fill="var(--metal)" />
      <rect x="151" y="94" width="9" height="12" rx="2" fill="var(--metal)" />
      <circle cx="100" cy="100" r="45" fill={COLORS.dial} />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d="M100 60v8" stroke="var(--metal)" strokeWidth="3" transform={`rotate(${i * 30} 100 100)`} />
      ))}
      <path d="M97 104 100 76l3 28z" fill="#14211f" transform={`rotate(${minutes / 2} 100 100)`} />
      <path d="M98 105 100 64l2 41z" fill="#14211f" transform={`rotate(${minutes * 6} 100 100)`} />
    </g>
  );
}

function Ring() {
  return (
    <g>
      <circle cx="100" cy="126" r="50" fill="none" stroke="var(--metal)" strokeWidth="9" />
      <path d="m80 52 12 26h16l12-26" fill="none" stroke="var(--metal)" strokeWidth="4" />
      <path d="M72 44 84 30h32l12 14-28 32z" fill="var(--gem)" />
      <path d="M72 44h56M84 30l6 14 10 32 10-32 6-14M90 44l10-14 10 14" fill="none" stroke="#fff" strokeOpacity=".6" />
    </g>
  );
}

function Necklace() {
  return (
    <g>
      {PEARLS.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={p.r} fill={COLORS.pearl} stroke="#00000022" />
      ))}
      <path d="m100 164 9 13-9 17-9-17z" fill="var(--gem)" stroke="var(--metal)" strokeWidth="2" />
    </g>
  );
}

/** Illustrations SVG affichées quand WebGL est absent ou perdu. */
export function Fallback({ section, metal, gem }: Props) {
  const id = SECTIONS[section].id;
  const shown = { accueil: [Watch], montre: [Watch], bague: [Ring], collier: [Necklace], vitrine: [Ring, Watch, Necklace] }[id];
  return (
    <div className="fallback" style={{ '--metal': METALS[metal].color, '--gem': GEMS[gem].color }}>
      {shown.map((Piece, i) => (
        <svg key={i} viewBox="0 0 200 200">
          <Piece />
        </svg>
      ))}
    </div>
  );
}
