import { useFrame, type ThreeElements } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { GEMS, SPEED, type GemId } from '../../config';
import { createGemMaterial } from '../gemMaterial';
import { brilliant } from '../geometry';
import { useStudio } from '../Lighting';
import { materials } from '../materials';

type Props = ThreeElements['group'] & { gem: GemId; refraction: boolean };

/** Pierre taillée. `refraction` suit les rayons dans la pierre (plus beau, plus coûteux). */
export function Gem({ gem, refraction, ...group }: Props) {
  const geometry = useMemo(brilliant, []);
  const studio = useStudio();
  const initial = useRef(GEMS[gem].color).current;
  const goal = useMemo(() => new THREE.Color(GEMS[gem].color), [gem]);
  const refractive = useMemo(
    () => (refraction && studio ? createGemMaterial(geometry, studio, initial) : null),
    [geometry, initial, refraction, studio],
  );
  useEffect(() => () => refractive?.dispose(), [refractive]);

  useFrame((_, dt) => {
    const color: THREE.Color = refractive ? refractive.uniforms.tint.value : materials.gemSimple.color;
    color.lerp(goal, 1 - Math.exp(-SPEED.colorChange * dt));
  });

  return (
    <group {...group}>
      <mesh geometry={geometry} material={refractive ?? materials.gemSimple} castShadow />
    </group>
  );
}
