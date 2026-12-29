import type { ThreeElements } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import type { GemId, QualitySettings } from '../../config';
import { brilliant, sparkling } from '../geometry';
import { materials } from '../materials';
import { Gem } from './Gem';
import { Instances, matrix } from './Instances';

const RADIUS = 1; // rayon de l'anneau
const GEM = 0.46; // taille de la pierre
const SEAT = 1.52; // hauteur de la pierre au-dessus du centre
const PRONGS = 6;

type Props = ThreeElements['group'] & { gem: GemId; quality: QualitySettings };

export function Ring({ gem, quality, ...group }: Props) {
  const parts = useMemo(() => {
    // Anneau : demi-jonc, plus fin vers le haut
    const band = new THREE.TorusGeometry(RADIUS, 0.1, 24, Math.round(160 * quality.segments));
    const pos = band.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      pos.setZ(i, pos.getZ(i) * (1.25 - 0.3 * Math.max(0, y)));
    }
    band.computeVertexNormals();

    // Griffes : partent de l'anneau et se referment sur la ceinture de la pierre
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.1, 0.98, 0),
      new THREE.Vector3(0.26, 1.16, 0),
      new THREE.Vector3(GEM + 0.015, SEAT, 0),
      new THREE.Vector3(GEM - 0.05, SEAT + 0.1, 0),
    ]);
    const prong = new THREE.TubeGeometry(curve, 24, 0.032, 10);
    const around = Array.from({ length: PRONGS }, (_, i) => ((i + 0.5) / PRONGS) * Math.PI * 2);
    const prongs = around.map((a) => matrix([0, 0, 0], [0, a, 0]));
    const tips = around.map((a) =>
      matrix([Math.cos(a) * (GEM - 0.05), SEAT + 0.1, -Math.sin(a) * (GEM - 0.05)]));

    // Pavage sur les épaules de l'anneau
    const pave: THREE.Matrix4[] = [];
    for (const side of [-1, 1])
      for (let i = 0; i < 8; i++) {
        const a = side * (0.3 + i * 0.125);
        const r = RADIUS + 0.098;
        pave.push(matrix([Math.sin(a) * r, Math.cos(a) * r, 0], [0, 0, -a], 0.056 - i * 0.002));
      }

    return {
      band, prong, prongs, tips, pave,
      tip: new THREE.SphereGeometry(0.036, 12, 10),
      stone: sparkling(brilliant()),
      basket: new THREE.TorusGeometry(0.29, 0.024, 10, 64).rotateX(Math.PI / 2),
    };
  }, [quality.segments]);

  return (
    <group {...group}>
      <mesh geometry={parts.band} material={materials.polished} castShadow receiveShadow />
      <mesh geometry={parts.basket} material={materials.polished} position-y={1.22} castShadow />
      <Instances geometry={parts.prong} material={materials.polished} matrices={parts.prongs} />
      <Instances geometry={parts.tip} material={materials.polished} matrices={parts.tips} />
      <Instances geometry={parts.stone} material={materials.pave} matrices={parts.pave} />
      <Gem gem={gem} refraction={quality.refraction} position={[0, SEAT, 0]} scale={GEM} />
    </group>
  );
}
