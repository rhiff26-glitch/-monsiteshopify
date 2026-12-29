import type { ThreeElements } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import type { GemId, QualitySettings } from '../../config';
import { materials } from '../materials';
import { Gem } from './Gem';
import { Instances, matrix } from './Instances';

const BIG = 0.165; // rayon de la perle centrale
const SMALL = 0.085; // rayon des perles près du fermoir
const LOOP = { x: 1.3, y: 1.45 }; // demi-largeur et demi-hauteur du collier

type Props = ThreeElements['group'] & { gem: GemId; quality: QualitySettings };

export function Necklace({ gem, quality, ...group }: Props) {
  const parts = useMemo(() => {
    // angle 0 = bas (pendentif), ±PI = fermoir. Forme d'œuf : plus étroite en haut.
    const point = (a: number) =>
      new THREE.Vector3(Math.sin(a) * LOOP.x * (1 + 0.12 * Math.cos(a)), -Math.cos(a) * LOOP.y, 0);
    const sizeAt = (a: number) => THREE.MathUtils.lerp(BIG, SMALL, Math.min(1, Math.abs(a) / 2.6));

    const pearls: THREE.Matrix4[] = [];
    const beads: THREE.Matrix4[] = [];
    const place = (a: number, r: number, list: THREE.Matrix4[]) => {
      const p = point(a);
      list.push(matrix([p.x, p.y, p.z], [a * 3, a * 7, 0], r));
    };
    let end = 0; // position de la dernière perle
    place(0, BIG, pearls);
    for (const side of [-1, 1]) {
      let a = 0;
      let previous = BIG;
      // Avance le long de la courbe jusqu'à ce que deux perles voisines se touchent.
      for (;;) {
        const from = point(a);
        const r = sizeAt(a + 0.1);
        let next = a;
        while (point(next).distanceTo(from) < previous + r + 0.045) next += 0.002;
        if (next > Math.PI - 0.2) break;
        place(side * (a + (next - a) * (previous / (previous + r))), 0.034, beads);
        place(side * next, r, pearls);
        a = next;
        previous = r;
      }
      end = point(a).x - previous;
    }
    return {
      pearls, beads,
      sphere: new THREE.SphereGeometry(1, Math.round(48 * quality.segments), Math.round(32 * quality.segments)),
      clasp: new THREE.CapsuleGeometry(0.06, end * 2 - 0.12, 8, 20).rotateZ(Math.PI / 2),
      bail: new THREE.TorusGeometry(0.075, 0.02, 12, 40),
      collar: new THREE.TorusGeometry(0.262, 0.026, 12, 64),
    };
  }, [quality.segments]);

  const bottom = -LOOP.y - BIG;
  return (
    <group {...group}>
      <Instances geometry={parts.sphere} material={materials.pearl} matrices={parts.pearls} />
      <Instances geometry={parts.sphere} material={materials.polished} matrices={parts.beads} />
      <mesh geometry={parts.clasp} material={materials.polished} position-y={LOOP.y} castShadow />
      <mesh geometry={parts.bail} material={materials.polished} position-y={bottom - 0.05} rotation-y={Math.PI / 2} castShadow />
      <group position-y={bottom - 0.4}>
        <mesh geometry={parts.collar} material={materials.polished} castShadow />
        <Gem gem={gem} refraction={quality.refraction} rotation-x={Math.PI / 2} scale={0.25} />
      </group>
    </group>
  );
}
