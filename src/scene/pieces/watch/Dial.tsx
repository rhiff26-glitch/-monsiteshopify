import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { WatchKind } from '../../../config';
import { barMatrices, roman, sparkling, squareDigits, turned } from '../../geometry';
import { materials } from '../../materials';
import { Instances, matrix } from '../Instances';

export const DIAL_RADIUS = 0.87;
const TURN = Math.PI * 2;
const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
const FONT = '"Albert Sans Variable", sans-serif';

// Compteurs de la Geneva : position, rayon et graduations
export const SUBDIALS = [
  { id: 'minutes', x: -0.4, y: 0, r: 0.19, labels: ['60', '10', '20', '30', '40', '50'] },
  { id: 'day', x: 0.4, y: 0, r: 0.19, labels: ['24', '4', '8', '12', '16', '20'] },
  { id: 'seconds', x: 0, y: -0.36, r: 0.21, labels: ['60', '20', '40'] },
];

/** Fond du cadran : effet soleil, puis date ou compteurs selon le modèle. */
function paint(size: number, kind: WatchKind, color: string) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  const c = size / 2;
  const u = c / DIAL_RADIUS; // une unité 3D en pixels
  g.fillStyle = color;
  g.fillRect(0, 0, size, size);

  // Reflet soleil : deux faisceaux clairs opposés
  const sun = g.createConicGradient(0.6, c, c);
  for (let i = 0; i <= 8; i++) sun.addColorStop(i / 8, i % 4 === 1 ? 'rgba(255,255,255,.3)' : 'rgba(0,0,0,.16)');
  g.fillStyle = sun;
  g.fillRect(0, 0, size, size);
  const edge = g.createRadialGradient(c, c, c * 0.45, c, c, c);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,.4)');
  g.fillStyle = edge;
  g.fillRect(0, 0, size, size);

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (kind === 'strass') {
    const [x, w, h] = [c + 0.43 * u, 0.15 * u, 0.115 * u];
    g.fillStyle = '#d9b04a';
    g.fillRect(x - w / 2 - 5, c - h / 2 - 5, w + 10, h + 10);
    g.fillStyle = '#f6f4ee';
    g.fillRect(x - w / 2, c - h / 2, w, h);
    g.fillStyle = '#111';
    g.font = `700 ${h * 0.85}px ${FONT}`;
    g.fillText(String(new Date().getDate()), x, c + h * 0.05);
  } else {
    g.strokeStyle = g.fillStyle = '#e9ebee';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TURN;
      g.lineWidth = i % 5 ? 2 : 5;
      g.beginPath();
      g.moveTo(c + Math.sin(a) * 0.82 * u, c - Math.cos(a) * 0.82 * u);
      g.lineTo(c + Math.sin(a) * 0.855 * u, c - Math.cos(a) * 0.855 * u);
      g.stroke();
    }
    g.font = `600 ${0.085 * u}px Georgia, "Times New Roman", serif`;
    g.fillText('GENEVA', c, c - 0.35 * u);
    for (const { x, y, r, labels } of SUBDIALS) {
      const [sx, sy] = [c + x * u, c - y * u];
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.beginPath();
      g.arc(sx, sy, r * u, 0, TURN);
      g.fill();
      g.fillStyle = '#f2f3f5';
      g.font = `600 ${0.055 * u}px ${FONT}`;
      labels.forEach((label, i) => {
        const a = (i / labels.length) * TURN;
        g.fillText(label, sx + Math.sin(a) * r * 0.7 * u, sy - Math.cos(a) * r * 0.7 * u);
      });
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function Dial({ kind, color, segments }: { kind: WatchKind; color: string; segments: number }) {
  const texture = useMemo(() => paint(segments > 100 ? 2048 : 1024, kind, color), [kind, color, segments]);
  useEffect(() => () => texture.dispose(), [texture]);

  const parts = useMemo(() => {
    const bars: THREE.Matrix4[] = [];
    const stones: THREE.Matrix4[] = [];
    const wedges: THREE.Matrix4[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TURN;
      const around = (r: number) => matrix([Math.sin(a) * r, Math.cos(a) * r, 0], [0, 0, -a]);
      if (kind === 'strass') {
        // Chiffres romains, avec un rang de strass sur chaque jambage
        const H = 0.2;
        const place = around(0.7);
        const strokes = roman(ROMAN[i]);
        bars.push(...barMatrices(strokes, place, H, 0.034, 0.016));
        for (const [x0, y0, x1, y1] of strokes)
          for (let k = 0; k < 6; k++) {
            const t = k / 5;
            stones.push(place.clone().multiply(matrix([(x0 + (x1 - x0) * t) * H, (y0 + (y1 - y0) * t) * H, 0.02], [Math.random() - 0.5, Math.random() - 0.5, 0], 0.018)));
          }
      } else if (i % 2 === 0) {
        // Grands chiffres carrés, droits
        const r = i % 6 === 0 ? 0.64 : 0.66;
        bars.push(...barMatrices(squareDigits(String(i || 12)), matrix([Math.sin(a) * r, Math.cos(a) * r, 0]), 0.15, 0.03, 0.022));
      } else if (i !== 3 && i !== 9) {
        wedges.push(around(0.7));
      } else {
        wedges.push(around(0.72).multiply(matrix([0, 0, 0], [0, 0, 0], [1, 0.7, 1])));
      }
    }
    return {
      bars, stones, wedges,
      face: new THREE.CircleGeometry(DIAL_RADIUS, segments),
      edge: turned([[0, -0.02], [DIAL_RADIUS, -0.02], [DIAL_RADIUS, 0]], segments),
      unit: new THREE.BoxGeometry(1, 1, 1),
      stone: sparkling(new THREE.CylinderGeometry(0.5, 1, 0.6, 7, 1).rotateX(Math.PI / 2)),
      wedge: new THREE.CylinderGeometry(0.032, 0.014, 0.17, 4, 1).rotateY(Math.PI / 4),
      rim: new THREE.TorusGeometry(1, 0.045, 8, 48),
    };
  }, [kind, segments]);

  return (
    <group position-z={0.052}>
      <mesh geometry={parts.face} receiveShadow>
        <meshStandardMaterial map={texture} metalness={0} roughness={0.8} envMapIntensity={0.5} />
      </mesh>
      <mesh geometry={parts.edge} material={materials.brass} position-z={-0.002} castShadow />
      <Instances geometry={parts.unit} material={materials.silver} matrices={parts.bars} />
      {kind === 'strass' ? (
        <Instances geometry={parts.stone} material={materials.pave} matrices={parts.stones} shadows={false} />
      ) : (
        <>
          <Instances geometry={parts.wedge} material={materials.silver} matrices={parts.wedges} />
          {SUBDIALS.map(({ id, x, y, r }) => (
            <mesh key={id} geometry={parts.rim} material={materials.silver} position={[x, y, 0.004]} scale={[r, r, r]} />
          ))}
        </>
      )}
    </group>
  );
}
