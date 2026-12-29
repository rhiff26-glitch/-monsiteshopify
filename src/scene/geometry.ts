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

/** Bracelet : une section arrondie glissée le long d'une boucle dans le plan YZ. */
export function strap(detail: number) {
  const half: P2[] = [[0.86, -0.05], [1.32, -0.24], [1.6, -0.78], [1.62, -1.5], [1.2, -2.15], [0.55, -2.42]];
  const path = [...half, [0, -2.47] as P2, ...half.slice().reverse().map(([y, z]) => [-y, z] as P2)];
  const curve = new THREE.CatmullRomCurve3(path.map(([y, z]) => new THREE.Vector3(0, y, z)));
  const rows = Math.round(140 * detail);
  const cols = 32;
  const widthAt = (t: number) => 0.94 - 0.2 * Math.sin(Math.PI * t); // plus étroit à l'arrière
  const frame = (t: number) => {
    const p = curve.getPointAt(t);
    const d = curve.getTangentAt(t);
    return { p, normal: new THREE.Vector3(0, d.z, -d.y).negate() }; // vers l'extérieur
  };

  const pos: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const { p, normal } = frame(i / rows);
    for (let j = 0; j < cols; j++) {
      const a = (j / cols) * TAU;
      const pow = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
      const x = (pow(Math.cos(a), 0.3) * widthAt(i / rows)) / 2;
      const h = pow(Math.sin(a), 0.6) * 0.055;
      pos.push(x, p.y + normal.y * h, p.z + normal.z * h);
      if (i < rows) {
        const q = i * cols + j;
        const r = i * cols + ((j + 1) % cols);
        index.push(q, r, q + cols, r, r + cols, q + cols);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();

  // Coutures sur les deux bords
  const stitches: THREE.Matrix4[] = [];
  const count = 74;
  for (let i = 1; i < count; i++) {
    const t = i / count;
    const { p, normal } = frame(t);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), curve.getTangentAt(t));
    for (const side of [-1, 1]) {
      const v = p.clone().addScaledVector(normal, 0.047);
      v.x = side * (widthAt(t) / 2 - 0.07);
      stitches.push(new THREE.Matrix4().compose(v, q, new THREE.Vector3(1, 1, 1)));
    }
  }
  return { geometry, stitches };
}

/** Corne de la boîte, qui tient le bracelet. */
export function lug() {
  const s = new THREE.Shape();
  s.moveTo(0.72, 0.07);
  s.lineTo(0.95, 0.07);
  s.quadraticCurveTo(1.12, 0.05, 1.2, -0.18);
  s.lineTo(1.1, -0.18);
  s.quadraticCurveTo(0.98, -0.13, 0.72, -0.13);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.1, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 3, curveSegments: 12,
  }).translate(0, 0, -0.05);
  // (x, y, z) -> (z, x, y) : le profil passe dans le plan YZ
  return g.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
}
