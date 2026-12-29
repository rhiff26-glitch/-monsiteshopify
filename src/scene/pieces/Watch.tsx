import { useFrame, type ThreeElements } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { WATCHES, type QualitySettings, type WatchId, type WatchKind } from '../../config';
import { prefersReducedMotion } from '../../lib/device';
import { clamp01, scroll, smooth } from '../../lib/scroll';
import { dauphineHand, turned } from '../geometry';
import { materials } from '../materials';
import { Bracelet } from './watch/Bracelet';
import { ChronoBezel, StrassBezel } from './watch/Bezel';
import { DIAL_RADIUS, Dial, SUBDIALS } from './watch/Dial';
import { QuartzMovement } from './watch/QuartzMovement';

// Éclaté : à quel moment du scroll (0 à 1) chaque couche part, et jusqu'où (axe Z)
const LAYERS = {
  bezel: { start: 0.06, travel: 2.8 },
  hands: { start: 0.24, travel: 2.25 },
  dial: { start: 0.42, travel: 1.7 },
  movement: { start: 0.6, travel: 0.9 },
};
type Layer = keyof typeof LAYERS;
const LIFT = 0.22; // durée du départ d'une couche
const TURN = Math.PI * 2;

/** Aiguilles à l'heure du visiteur ; la trotteuse avance par seconde, comme sur un quartz. */
function Hands({ kind }: { kind: WatchKind }) {
  const refs = useRef<Record<string, THREE.Object3D | null>>({});
  const strass = kind === 'strass';
  const parts = useMemo(() => ({
    hour: dauphineHand(0.42, strass ? 0.055 : 0.1),
    minute: dauphineHand(0.64, strass ? 0.045 : 0.085),
    second: new THREE.BoxGeometry(0.012, 0.88, 0.01).translate(0, 0.27, 0),
    small: dauphineHand(0.13, 0.03),
    hub: new THREE.CylinderGeometry(0.035, 0.035, 0.07, 24).rotateX(Math.PI / 2),
  }), [strass]);
  useEffect(() => () => Object.values(parts).forEach((g) => g.dispose()), [parts]);

  useFrame(() => {
    const now = new Date();
    const s = now.getSeconds();
    const m = now.getMinutes() + s / 60;
    const h = now.getHours() + m / 60;
    const turn = (name: string, ratio: number) => {
      const o = refs.current[name];
      if (o) o.rotation.z = -ratio * TURN;
    };
    turn('hour', h / 12);
    turn('minute', m / 60);
    turn('second', s / 60);
    turn('day', h / 24); // compteur 24 h de la Geneva
  });

  const metal = strass ? materials.gold : materials.silver;
  const keep = (name: string) => (o: THREE.Object3D | null) => { refs.current[name] = o; };
  return (
    <>
      <mesh ref={keep('hour')} geometry={parts.hour} material={metal} position-z={0.105} castShadow />
      <mesh ref={keep('minute')} geometry={parts.minute} material={metal} position-z={0.13} castShadow />
      <mesh ref={keep('second')} geometry={parts.second} material={metal} position-z={0.16} castShadow />
      <mesh geometry={parts.hub} material={materials.gold} position-z={0.135} />
      {!strass && SUBDIALS.map(({ id, x, y }) => (
        <mesh key={id} ref={keep(id)} geometry={parts.small} material={materials.gold} position={[x, y, 0.07]} />
      ))}
    </>
  );
}

function Case({ kind, segments }: { kind: WatchKind; segments: number }) {
  const parts = useMemo(() => ({
    ring: turned([[0.86, -0.18], [0.92, -0.18], [1.0, -0.11], [1.02, 0.02], [1.0, 0.07], [0.86, 0.07], [0.86, -0.18]], segments),
    back: turned([[0, -0.2], [0.82, -0.2], [0.87, -0.17], [0.87, -0.14], [0, -0.14]], segments),
    crown: new THREE.CylinderGeometry(0.1, 0.1, 0.15, 28, 1).rotateZ(Math.PI / 2),
    pusher: new THREE.CylinderGeometry(0.06, 0.06, 0.17, 20, 1).rotateZ(Math.PI / 2),
    stem: new THREE.CylinderGeometry(0.04, 0.04, 0.14, 16).rotateZ(Math.PI / 2),
  }), [segments]);
  const body = kind === 'strass' ? materials.silver : materials.gold;
  return (
    <>
      <mesh geometry={parts.ring} material={body} castShadow receiveShadow />
      <mesh geometry={parts.back} material={body} receiveShadow />
      <mesh geometry={parts.crown} material={materials.gold} position={[1.13, 0, -0.04]} castShadow />
      {/* Poussoirs de la Geneva, à deux et quatre heures */}
      {kind === 'chrono' && [0.5, -0.5].map((a) => (
        <group key={a} rotation-z={a}>
          <mesh geometry={parts.stem} material={materials.gold} position={[1.08, 0, -0.04]} />
          <mesh geometry={parts.pusher} material={materials.goldTextured} position={[1.2, 0, -0.04]} castShadow />
        </group>
      ))}
    </>
  );
}

type Props = ThreeElements['group'] & { model: WatchId; quality: QualitySettings; exploded?: boolean };

/** Montre complète. `exploded` : s'ouvre avec le scroll de la section « montre ». */
export function Watch({ model, quality, exploded = false, ...group }: Props) {
  const { kind, color } = WATCHES[model];
  const segments = Math.round(144 * quality.segments);
  const still = useMemo(prefersReducedMotion, []);
  const layers = useRef<Partial<Record<Layer, THREE.Group | null>>>({});

  const crystal = useMemo(() => turned(
    Array.from({ length: 13 }, (_, i) => {
      const r = DIAL_RADIUS * (1 - i / 12);
      return [r, 0.17 + 0.06 * (1 - (r / DIAL_RADIUS) ** 2)] as [number, number];
    }), Math.round(segments / 2)), [segments]);

  useFrame(() => {
    if (!exploded) return;
    // La montre se referme pendant le passage vers la section suivante.
    const progress = scroll.position < 1 ? 0 : scroll.local[1];
    for (const key of Object.keys(LAYERS) as Layer[]) {
      const layer = layers.current[key];
      if (layer) layer.position.z = smooth(clamp01((progress - LAYERS[key].start) / LIFT)) * LAYERS[key].travel;
    }
  });
  const layer = (key: Layer) => (g: THREE.Group | null) => { layers.current[key] = g; };

  return (
    <group {...group}>
      <Case kind={kind} segments={segments} />
      <Bracelet key={kind} kind={kind} />

      <group ref={layer('movement')}><QuartzMovement segments={segments} still={still} /></group>
      <group ref={layer('dial')}><Dial key={kind} kind={kind} color={color} segments={segments} /></group>
      <group ref={layer('hands')}><Hands kind={kind} /></group>
      <group ref={layer('bezel')}>
        {kind === 'strass' ? <StrassBezel segments={segments} /> : <ChronoBezel segments={segments} />}
        <mesh geometry={crystal} material={materials.crystal} />
        {/* Loupe sur la date */}
        {kind === 'strass' && (
          <mesh position={[0.43, 0, 0.215]} scale={[0.13, 0.1, 0.035]} material={materials.crystal}>
            <sphereGeometry args={[1, 24, 12]} />
          </mesh>
        )}
      </group>
    </group>
  );
}
