import { useMemo } from 'react';
import * as THREE from 'three';
import { barMatrices, brilliant, sparkling, squareDigits, turned } from '../../geometry';
import { materials } from '../../materials';
import { Instances, matrix } from '../Instances';

const STONES = 30; // strass autour du cadran
const TURN = Math.PI * 2;
const onCircle = (n: number, r: number, z: number, scale = 1, offset = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((i + offset) / n) * TURN;
    return matrix([Math.sin(a) * r, Math.cos(a) * r, z], [0, 0, -a], scale);
  });

/** Lunette dorée sertie de gros strass ronds. */
export function StrassBezel({ segments }: { segments: number }) {
  const parts = useMemo(() => ({
    ring: turned([[0.86, 0.07], [1.07, 0.07], [1.08, 0.12], [1.04, 0.17], [0.89, 0.17], [0.86, 0.15], [0.86, 0.07]], segments),
    stone: sparkling(brilliant().rotateX(Math.PI / 2)),
    // Chaque strass est tourné et incliné un peu au hasard
    stones: onCircle(STONES, 0.965, 0.175, 0.08).map((m) =>
      m.multiply(matrix([0, 0, 0], [Math.random() * 0.4 - 0.2, Math.random() * 0.4 - 0.2, Math.random() * 3]))),
    cup: new THREE.TorusGeometry(0.086, 0.011, 8, 24),
    cups: onCircle(STONES, 0.965, 0.178),
    bead: new THREE.SphereGeometry(0.02, 10, 8),
    beads: [...onCircle(STONES, 1.045, 0.175, 1, 0.5), ...onCircle(STONES, 0.89, 0.18, 0.8, 0.5)],
  }), [segments]);
  return (
    <>
      <mesh geometry={parts.ring} material={materials.gold} castShadow receiveShadow />
      <Instances geometry={parts.cup} material={materials.gold} matrices={parts.cups} />
      <Instances geometry={parts.bead} material={materials.gold} matrices={parts.beads} />
      <Instances geometry={parts.stone} material={materials.pave} matrices={parts.stones} shadows={false} />
    </>
  );
}

/** Lunette de la Geneva : bord torsadé, chiffres et triangles noirs. */
export function ChronoBezel({ segments }: { segments: number }) {
  const parts = useMemo(() => {
    const marks = ['05', '15', '25', '35', '45', '55'].flatMap((n, i) => {
      const a = ((i * 2 + 1) / 12) * TURN;
      const place = matrix([Math.sin(a) * 0.975, Math.cos(a) * 0.975, 0.18], [0, 0, -a]);
      return barMatrices(squareDigits(n), place, 0.085, 0.024, 0.012);
    });
    return {
      ring: turned([[0.86, 0.07], [1.08, 0.07], [1.08, 0.13], [1.05, 0.18], [0.9, 0.18], [0.86, 0.15], [0.86, 0.07]], segments),
      unit: new THREE.BoxGeometry(1, 1, 1),
      marks,
      triangle: new THREE.CylinderGeometry(0.07, 0.07, 0.014, 3).rotateX(Math.PI / 2).rotateZ(Math.PI),
      triangles: onCircle(6, 0.97, 0.186),
      strand: new THREE.CapsuleGeometry(0.026, 0.075, 4, 10).rotateZ(0.85),
      strands: onCircle(84, 1.085, 0.11),
    };
  }, [segments]);
  return (
    <>
      <mesh geometry={parts.ring} material={materials.gold} castShadow receiveShadow />
      <Instances geometry={parts.strand} material={materials.gold} matrices={parts.strands} />
      <Instances geometry={parts.unit} material={materials.enamel} matrices={parts.marks} shadows={false} />
      <Instances geometry={parts.triangle} material={materials.enamel} matrices={parts.triangles} shadows={false} />
    </>
  );
}
