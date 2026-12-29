import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { METALS, PLACES, SPEED, type GemId, type MetalId, type QualitySettings, type WatchId } from '../config';
import { prefersReducedMotion } from '../lib/device';
import { rigTarget } from './CameraRig';
import { materials } from './materials';
import { Necklace } from './pieces/Necklace';
import { Ring } from './pieces/Ring';
import { Watch } from './pieces/Watch';

/** Place une pièce, la balance doucement et la masque quand la caméra est loin. */
function Stand({ place, sway = true, children }: { place: readonly [number, number, number]; sway?: boolean; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const still = useMemo(prefersReducedMotion, []);
  useFrame(({ clock }) => {
    const g = ref.current!;
    g.visible = Math.abs(rigTarget.y - place[1]) < 9;
    if (sway && !still) g.rotation.y = Math.sin(clock.elapsedTime * SPEED.sway) * SPEED.swayAngle;
  });
  return <group ref={ref} position={[...place]}>{children}</group>;
}

function Plinth({ x, z = 0, top, radius }: { x: number; z?: number; top: number; radius: number }) {
  const height = 18; // descend hors du cadre
  return (
    <mesh position={[x, top - height / 2, z]} material={materials.plinth} castShadow receiveShadow>
      <cylinderGeometry args={[radius, radius, height, 96]} />
    </mesh>
  );
}

interface Props {
  watch: WatchId;
  metal: MetalId;
  gem: GemId;
  quality: QualitySettings;
}

export function Pieces({ watch, metal, gem, quality }: Props) {
  const goal = useMemo(() => new THREE.Color(METALS[metal].color), [metal]);
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-SPEED.colorChange * dt);
    materials.polished.color.lerp(goal, k);
    materials.brushed.color.lerp(goal, k);
  });

  return (
    <>
      <Stand place={PLACES.watch}><Watch model={watch} quality={quality} exploded /></Stand>
      <Stand place={PLACES.ring}><Ring quality={quality} gem={gem} /></Stand>
      <Stand place={PLACES.necklace}><Necklace quality={quality} gem={gem} /></Stand>

      {/* Vitrine finale : les trois pièces sur leurs socles */}
      <Stand place={PLACES.showcase} sway={false}>
        <Plinth x={0} top={-1.08} radius={1.25} z={-0.9} />
        <Watch model={watch} quality={quality} position={[0, 0.98, 0.2]} rotation={[-0.35, 0, 0]} />
        <Plinth x={-2.05} top={-1.5} radius={0.85} z={0.4} />
        <Ring quality={quality} gem={gem} position={[-2.05, -0.78, 0.4]} rotation={[0, 0.45, 0]} scale={0.66} />
        <Plinth x={2.1} top={-1.65} radius={1.2} z={0.5} />
        <Necklace quality={quality} gem={gem} position={[2.1, -1.535, 0.25]} rotation={[-Math.PI / 2, 0, 0.25]} scale={0.6} />
      </Stand>
    </>
  );
}
