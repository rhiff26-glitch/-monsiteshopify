import { useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { WatchKind } from '../../../config';
import { braceletRows, shoulder, shoulderTop, sparkling } from '../../geometry';
import { materials } from '../../materials';
import { Instances, matrix } from '../Instances';

// Trois maillons par rang. pitch = longueur d'un maillon
const STYLE = {
  strass: { pitch: 0.25, center: 0.3, side: 0.29 },
  chrono: { pitch: 0.4, center: 0.38, side: 0.27 },
};
const THICK = 0.12;

/** Un strass : petite pyramide tronquée à huit pans. */
const strassShape = () => sparkling(new THREE.CylinderGeometry(0.5, 1, 0.55, 8, 1).rotateX(Math.PI / 2));
/** Légère inclinaison au hasard : chaque strass renvoie la lumière autrement. */
const tilt = () => (Math.random() - 0.5) * 0.5;

/** Bracelet et épaules de la boîte, sertis ou lisses selon le modèle. */
export function Bracelet({ kind }: { kind: WatchKind }) {
  const strass = kind === 'strass';
  const parts = useMemo(() => {
    const { pitch, center, side } = STYLE[kind];
    const { rows, length, frame } = braceletRows(pitch);
    const sides: THREE.Matrix4[] = [];
    const centers: THREE.Matrix4[] = [];
    const stones: THREE.Matrix4[] = [];
    const grain: THREE.Matrix4[] = [];

    const link = (row: number, x: number, width: number, list: THREE.Matrix4[]) => {
      const { matrix: base, taper } = frame(row);
      const place = base.clone().multiply(matrix([x * taper, 0, 0]));
      list.push(place.clone().multiply(matrix([0, 0, 0], [0, 0, 0], [taper, 1, 1])));
      if (strass) {
        for (const i of [-1, 0, 1]) for (const j of [-0.5, 0.5])
          stones.push(place.clone().multiply(matrix([i * width * 0.3 * taper, j * length * 0.44, THICK / 2 + 0.008], [tilt(), tilt(), 0], 0.042)));
      } else if (list === centers) {
        // Maillon central texturé en pointes, comme sur la Geneva
        for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++)
          grain.push(place.clone().multiply(matrix([i * width * 0.135 * taper, j * length * 0.13, THICK / 2 + 0.004], [0, 0, Math.PI / 8], 0.027)));
      }
    };
    for (let r = 0; r <= rows; r++) {
      for (const s of [-1, 1]) link(r, s * (center / 2 + side / 2 + 0.008), side, sides);
      if (r < rows) link(r + 0.5, 0, center, centers);
    }

    // Épaules : une forme, tournée ou retournée aux quatre coins
    const right = shoulder(center / 2 + 0.02);
    const corners = [matrix([0, 0, 0]), matrix([0, 0, 0], [0, 0, 0], [-1, 1, 1]), matrix([0, 0, 0], [0, 0, 0], [1, -1, 1]), matrix([0, 0, 0], [0, 0, 0], [-1, -1, 1])];
    const shoulders = corners.map((m) => {
      const g = right.clone().applyMatrix4(m);
      g.computeVertexNormals();
      return g;
    });
    if (strass)
      for (const m of corners)
        for (let y = 0.8; y < 1.25; y += 0.092)
          for (let x = center / 2 + 0.08; x < 0.76 - (y - 0.7) * 0.25; x += 0.092) {
            if (Math.hypot(x, y) < 1.05) continue; // caché sous la lunette
            const p = new THREE.Vector3(x, y, shoulderTop(y) + 0.008).applyMatrix4(m);
            stones.push(matrix([p.x, p.y, p.z], [tilt() - Math.sign(p.y) * 0.3, tilt(), 0], 0.042));
          }
    // Maillon qui relie la boîte au bracelet, au centre
    for (const s of [-1, 1]) centers.push(matrix([0, s * 1.05, -0.075], [-s * 0.3, 0, 0], [1, 0.24 / length, 1]));

    return {
      sides, centers, stones, grain, shoulders,
      sideLink: new RoundedBoxGeometry(side, length * 0.96, THICK, 3, 0.025),
      centerLink: new RoundedBoxGeometry(center, length * 0.96, THICK, 3, 0.025),
      stone: strassShape(),
      point: new THREE.CylinderGeometry(0.15, 1, 0.5, 4, 1).rotateX(Math.PI / 2),
    };
  }, [kind, strass]);

  const body = strass ? materials.silver : materials.gold;
  return (
    <>
      <Instances geometry={parts.sideLink} material={body} matrices={parts.sides} />
      <Instances geometry={parts.centerLink} material={strass ? materials.gold : materials.goldTextured} matrices={parts.centers} />
      {parts.shoulders.map((g, i) => <mesh key={i} geometry={g} material={body} castShadow receiveShadow />)}
      {strass
        ? <Instances geometry={parts.stone} material={materials.pave} matrices={parts.stones} shadows={false} />
        : <Instances geometry={parts.point} material={materials.gold} matrices={parts.grain} shadows={false} />}
    </>
  );
}
