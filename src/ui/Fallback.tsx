import { COLORS, GEMS, METALS, SECTIONS, WATCHES, type GemId, type MetalId, type WatchId } from '../config';

interface Props {
  section: number;
  watch: WatchId;
  metal: MetalId;
  gem: GemId;
}

const PEARLS = Array.from({ length: 29 }, (_, i) => {
  const t = (i / 28) * 2 - 1; // -1 à 1, 0 = perle centrale
  return { x: 100 + Math.sin(t * 2.95) * 62, y: 92 + Math.cos(t * 2.95) * 62, r: 8.5 - Math.abs(t) * 3.4 };
});

function Watch({ watch }: { watch: WatchId }) {
  const { color, kind } = WATCHES[watch];
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  const strass = kind === 'strass';
  const gold = COLORS.watchGold;
  const side = strass ? COLORS.watchSilver : gold;
  return (
    <g>
      <path d="M66 62 76 2h48l10 60M66 138l10 60h48l10-60" fill={side} />
      <path d="M91 60V2h18v58M91 140v58h18v-58" fill={gold} />
      <path d="M72 14h56M70 28h60M68 42h64M68 158h64M70 172h60M72 186h56" stroke="#0004" />
      <rect x="151" y="94" width="9" height="12" rx="2" fill={gold} />
      <circle cx="100" cy="100" r="54" fill={gold} />
      <circle cx="100" cy="100" r="43" fill={color} />
      {Array.from({ length: strass ? 30 : 12 }, (_, i) => (
        <circle key={i} cx="100" cy="51.5" r={strass ? 4 : 2.4} fill={strass ? '#fff' : '#111'} transform={`rotate(${i * (strass ? 12 : 30)} 100 100)`} />
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d="M100 62v9" stroke="#e8e8e8" strokeWidth="4" transform={`rotate(${i * 30} 100 100)`} />
      ))}
      {!strass && [[80, 100], [120, 100], [100, 118]].map(([x, y]) => (
        <circle key={`${x}`} cx={x} cy={y} r="9" fill="none" stroke="#e8e8e8" />
      ))}
      <path d="M97 104 100 76l3 28z" fill={strass ? gold : '#fff'} transform={`rotate(${minutes / 2} 100 100)`} />
      <path d="M98 105 100 64l2 41z" fill={strass ? gold : '#fff'} transform={`rotate(${minutes * 6} 100 100)`} />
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
export function Fallback({ section, watch, metal, gem }: Props) {
  const id = SECTIONS[section].id;
  const shown = { accueil: [Watch], montre: [Watch], bague: [Ring], collier: [Necklace], vitrine: [Ring, Watch, Necklace] }[id];
  return (
    <div className="fallback" style={{ '--metal': METALS[metal].color, '--gem': GEMS[gem].color }}>
      {shown.map((Piece, i) => (
        <svg key={i} viewBox="0 0 200 200">
          <Piece watch={watch} />
        </svg>
      ))}
    </div>
  );
}
