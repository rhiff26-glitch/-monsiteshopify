import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';

const TAU = Math.PI * 2;
type P2 = [number, number];

/** Pièce tournée autour de l'axe Z. Points [rayon, hauteur], du bas extérieur vers le haut. */
export function turned(points: P2[], segments = 128) {
  // Un point juste avant et après chaque angle garde des arêtes nettes mais adoucies.
  const soft: THREE.Vector2[] = [];
  points.forEach(([x, y], i) => {
    const p = new THREE.Vector2(x, y);
    for (const n of [points[i - 1], points[i + 1]]) {
      if (!n) { soft.push(p.clone()); continue; }
      const d = new THREE.Vector2(n[0], n[1]).sub(p);
      soft.push(p.clone().add(d.setLength(Math.min(0.006, d.length() * 0.3))));
    }
  });
  return new THREE.LatheGeometry(soft, segments).rotateX(Math.PI / 2);
}

/** Engrenage ajouré. */
export function gear(radius: number, teeth: number, spokes: number, depth = 0.03) {
  const shape = new THREE.Shape();
  const root = radius - 0.028;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU;
    const step = TAU / teeth;
    ([[root, 0], [root, 0.4], [radius, 0.55], [radius, 0.8]] as P2[]).forEach(([r, k], j) => {
      const x = Math.cos(a + step * k) * r;
      const y = Math.sin(a + step * k) * r;
      if (i === 0 && j === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
  }
  shape.closePath();
  const outer = root - 0.035;
  const inner = radius * 0.28;
  for (let i = 0; i < spokes; i++) {
    const a0 = (i / spokes) * TAU + 0.14;
    const a1 = ((i + 1) / spokes) * TAU - 0.14;
    const hole = new THREE.Path();
    hole.absarc(0, 0, outer, a0, a1, false);
    hole.absarc(0, 0, inner, a1 - 0.12, a0 + 0.12, true);
    hole.closePath();
    shape.holes.push(hole);
  }
  return new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1, curveSegments: 10,
  }).center();
}

/** Aiguille dauphine : un losange allongé avec une arête centrale. */
export function dauphineHand(length: number, width: number) {
  const tail = -length * 0.18;
  const ridge = 0.02;
  return new ConvexGeometry([
    [0, length, 0], [-width / 2, 0, 0], [width / 2, 0, 0], [0, tail, 0], [0, 0, ridge],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
}

/** Pierre taille brillant : l'enveloppe convexe de couronnes de points donne les facettes. */
export function brilliant() {
  const points: THREE.Vector3[] = [];
  const ringOf = (n: number, r: number, y: number, offset = 0) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + offset) / n) * TAU;
      points.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
  };
  ringOf(8, 0.56, 0.34); // table
  ringOf(8, 0.83, 0.2, 0.5);
  ringOf(16, 1, 0.02); // ceinture
  ringOf(16, 1, -0.03);
  ringOf(8, 0.44, -0.52, 0.5); // pavillon
  points.push(new THREE.Vector3(0, -0.88, 0)); // pointe
  return new ConvexGeometry(points);
}

/** Sépare les facettes et varie leur éclat : la pierre scintille au lieu d'être unie. */
export function sparkling(source: THREE.BufferGeometry) {
  const g = source.index ? source.toNonIndexed() : source;
  const count = g.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 3) colors.fill([0.28, 0.6, 1, 1.5][Math.floor(Math.random() * 4)], i * 3, i * 3 + 9);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

/** Bracelet métallique : une boucle dans le plan YZ, découpée en rangs de maillons. */
export function braceletRows(pitch: number) {
  const half: P2[] = [[1.02, -0.1], [1.34, -0.27], [1.62, -0.78], [1.64, -1.5], [1.2, -2.15], [0.55, -2.42]];
  const path = [...half, [0, -2.47] as P2, ...half.slice().reverse().map(([y, z]) => [-y, z] as P2)];
  const curve = new THREE.CatmullRomCurve3(path.map(([y, z]) => new THREE.Vector3(0, y, z)));
  const rows = Math.round(curve.getLength() / pitch);
  /** Repère d'un maillon : X = largeur, Y = longueur, Z = vers l'extérieur. */
  const frame = (row: number) => {
    const t = THREE.MathUtils.clamp(row / rows, 0, 1);
    const along = curve.getTangentAt(t);
    const side = new THREE.Vector3(1, 0, 0);
    const m = new THREE.Matrix4().makeBasis(side, along, new THREE.Vector3().crossVectors(side, along));
    return { matrix: m.setPosition(curve.getPointAt(t)), taper: 1 - 0.16 * Math.sin(Math.PI * t) };
  };
  return { rows, length: curve.getLength() / rows, frame };
}

/** Épaule de la boîte, entre la lunette et le bracelet (côté droit, en haut). */
export function shoulder(inner: number) {
  const R = 0.93; // le bord intérieur suit la boîte, sans déborder sur le cadran
  const s = new THREE.Shape();
  s.moveTo(inner, 1.26);
  s.lineTo(0.63, 1.26);
  s.lineTo(0.84, 0.5);
  s.absarc(0, 0, R, Math.atan2(0.4, 0.84), Math.acos(inner / R), false);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.17, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3 });
  g.translate(0, 0, -0.13);
  // Cisaillement : l'épaule descend vers le bracelet
  return g.applyMatrix4(new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, 0, -SLOPE, 1, SLOPE * 0.7, 0, 0, 0, 1));
}
const SLOPE = 0.32;
export const shoulderTop = (y: number) => 0.062 - SLOPE * (y - 0.7);

// --- Chiffres construits en barrettes : [x0, y0, x1, y1] ---------------------
export type Bar = [number, number, number, number];

/** Chiffre romain centré, hauteur 1. */
export function roman(text: string): Bar[] {
  const width = (c: string) => (c === 'I' ? 0.29 : 0.58);
  const total = [...text].reduce((w, c) => w + width(c), 0);
  let x = -total / 2;
  const bars: Bar[] = [];
  for (const c of text) {
    const w = width(c);
    const l = x + 0.09;
    const r = x + w - 0.09;
    const m = x + w / 2;
    if (c === 'I') bars.push([m, -0.5, m, 0.5]);
    if (c === 'V') bars.push([l, 0.5, m, -0.5], [r, 0.5, m, -0.5]);
    if (c === 'X') bars.push([l, 0.5, r, -0.5], [r, 0.5, l, -0.5]);
    x += w;
  }
  return bars;
}

/** Nombre à chiffres carrés (sept segments), hauteur 1. */
export function squareDigits(text: string): Bar[] {
  const W = 0.27; // demi-largeur
  const seg: Record<string, Bar> = {
    a: [-W, 0.5, W, 0.5], b: [W, 0.5, W, 0], c: [W, 0, W, -0.5], d: [-W, -0.5, W, -0.5],
    e: [-W, 0, -W, -0.5], f: [-W, 0.5, -W, 0], g: [-W, 0, W, 0],
  };
  const digits: Record<string, string> = {
    0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 8: 'abcdefg',
  };
  const step = 0.82;
  return [...text].flatMap((n, i) =>
    [...digits[n]].map((k) => {
      const dx = (i - (text.length - 1) / 2) * step;
      const [x0, y0, x1, y1] = seg[k];
      return [x0 + dx, y0, x1 + dx, y1] as Bar;
    }));
}

/** Transforme des barrettes en matrices pour un cube unité. */
export function barMatrices(bars: Bar[], place: THREE.Matrix4, height: number, stroke: number, depth: number) {
  return bars.map(([x0, y0, x1, y1]) => {
    const dx = (x1 - x0) * height;
    const dy = (y1 - y0) * height;
    const local = new THREE.Matrix4().compose(
      new THREE.Vector3(((x0 + x1) / 2) * height, ((y0 + y1) / 2) * height, depth / 2),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.atan2(dy, dx) - Math.PI / 2),
      new THREE.Vector3(stroke, Math.hypot(dx, dy) + stroke, depth),
    );
    return place.clone().multiply(local);
  });
}
