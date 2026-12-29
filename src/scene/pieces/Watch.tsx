import { useFrame, type ThreeElements } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { COLORS, SPEED, type QualitySettings } from '../../config';
import { prefersReducedMotion } from '../../lib/device';
import { clamp01, scroll, smooth } from '../../lib/scroll';
import { dauphineHand, gear, lug, strap, turned } from '../geometry';
import { materials } from '../materials';
import { Instances, matrix } from './Instances';

// Éclaté : à quel moment du scroll (0 à 1) chaque couche part, et jusqu'où (axe Z)
const LAYERS = {
  crystal: { start: 0.06, travel: 2.8 },
  hands: { start: 0.24, travel: 2.25 },
  dial: { start: 0.42, travel: 1.7 },
  movement: { start: 0.6, travel: 0.9 },
};
const LIFT = 0.22; // durée du départ d'une couche

const SUB = -0.42; // centre de la petite seconde

/** Cadran dessiné sur un canvas : brossage soleil, minuterie, nom. */
function paintDial(canvas: HTMLCanvasElement) {
  const S = canvas.width;
  const g = canvas.getContext('2d')!;
  const c = S / 2;
  const ink = '#2b1712';
  g.fillStyle = COLORS.dial;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 1400; i++) {
    const a = Math.random() * Math.PI * 2;
    g.strokeStyle = Math.random() > 0.5 ? 'rgba(255,240,225,.07)' : 'rgba(80,25,10,.06)';
    g.lineWidth = 1 + Math.random() * 2;
    g.beginPath();
    g.moveTo(c, c);
    g.lineTo(c + Math.cos(a) * c, c + Math.sin(a) * c);
    g.stroke();
  }
  const ticks = (x: number, y: number, n: number, r0: number, r1: number, w: number) => {
    g.strokeStyle = ink;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const strong = i % 5 === 0;
      g.lineWidth = strong ? w * 2 : w;
      g.beginPath();
      g.moveTo(x + Math.sin(a) * (strong ? r0 * 0.975 : r0), y - Math.cos(a) * (strong ? r0 * 0.975 : r0));
      g.lineTo(x + Math.sin(a) * r1, y - Math.cos(a) * r1);
      g.stroke();
    }
  };
  ticks(c, c, 60, c * 0.93, c * 0.965, S / 640);
  // Petite seconde, avec ses cercles concentriques
  const y = c - (SUB / 0.86) * c;
  const r = c * 0.27;
  g.fillStyle = 'rgba(70,20,8,.13)';
  g.beginPath();
  g.arc(c, y, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(60,18,8,.2)';
  g.lineWidth = S / 1024;
  for (let k = r * 0.08; k < r * 0.8; k += S / 170) {
    g.beginPath();
    g.arc(c, y, k, 0, Math.PI * 2);
    g.stroke();
  }
  ticks(c, y, 60, r * 0.88, r * 0.97, S / 900);
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.font = `${S * 0.062}px "Tenor Sans", sans-serif`;
  g.fillText('Jdkg', c, c * 0.66);
}

function useDialTexture(size: number) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    paintDial(canvas);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [size]);
  useEffect(() => {
    // Redessine quand la police est prête
    document.fonts.load('40px "Tenor Sans"').then(() => {
      paintDial(texture.image as HTMLCanvasElement);
      texture.needsUpdate = true;
    }, () => {});
  }, [texture]);
  return texture;
}

// Rouages : position, rayon, dents, sens et vitesse, altitude
const GEARS: { p: [number, number]; r: number; teeth: number; spin: number; z: number }[] = [
  { p: [-0.35, 0.35], r: 0.3, teeth: 48, spin: 0.3, z: 0 },
  { p: [0, 0], r: 0.21, teeth: 34, spin: -0.43, z: 0.012 },
  { p: [0.3, 0.3], r: 0.23, teeth: 36, spin: 0.39, z: -0.012 },
  { p: [0.5, -0.04], r: 0.17, teeth: 28, spin: -0.53, z: 0.02 },
  { p: [0.42, -0.33], r: 0.12, teeth: 18, spin: 0.75, z: 0 },
];
const BALANCE: [number, number] = [0.03, -0.5];

function Movement({ detail, still }: { detail: number; still: boolean }) {
  const wheels = useRef<(THREE.Mesh | null)[]>([]);
  const balance = useRef<THREE.Group>(null);

  const parts = useMemo(() => {
    const seg = Math.round(96 * detail);
    const bridge = (pts: [number, number][]) => {
      const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'catmullrom', 0.6);
      return new THREE.ExtrudeGeometry(new THREE.Shape(curve.getPoints(60).map((p) => new THREE.Vector2(p.x, p.y))), {
        depth: 0.035, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2,
      });
    };
    const flat = Math.PI / 2;
    const pivots: [number, number][] = [...GEARS.map((g) => g.p), BALANCE, [-0.52, -0.12], [-0.4, -0.45]];
    const screws: [number, number][] = [[-0.66, -0.22], [-0.3, -0.62], [-0.27, -0.24], [0.74, 0.1], [0.08, 0.68], [-0.7, 0.12]];
    return {
      plate: turned([[0, -0.05], [0.82, -0.05], [0.82, 0], [0, 0]], seg),
      grain: Array.from({ length: 3 }, (_, i) => new THREE.TorusGeometry(0.79 - i * 0.03, 0.004, 6, seg)),
      gears: GEARS.map((g) => gear(g.r, g.teeth, 5)),
      bridgeA: bridge([[-0.72, -0.08], [-0.52, 0.02], [-0.28, -0.12], [-0.2, -0.32], [-0.24, -0.62], [-0.46, -0.62], [-0.68, -0.38]]),
      balanceRim: new THREE.TorusGeometry(0.215, 0.018, 10, seg),
      balanceArm: new THREE.BoxGeometry(0.42, 0.03, 0.018),
      balanceScrews: Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return matrix([Math.cos(a) * 0.238, Math.sin(a) * 0.238, 0], [0, 0, a - flat]);
      }),
      balanceScrew: new THREE.CylinderGeometry(0.013, 0.013, 0.026, 8),
      spring: new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(Array.from({ length: 120 }, (_, i) => {
          const a = i * 0.26;
          const r = 0.03 + (i / 120) * 0.12;
          return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0.02);
        })), Math.round(300 * detail), 0.003, 5),
      pivots: pivots.map(([x, y]) => matrix([x, y, 0.085], [flat, 0, 0])),
      settings: pivots.map(([x, y]) => matrix([x, y, 0.08], [flat, 0, 0], [1.55, 1, 1.55])),
      screws: screws.map(([x, y]) => matrix([x, y, 0.05], [flat, 0, 0], [1.1, 1.6, 1.1])),
      stud: new THREE.CylinderGeometry(0.026, 0.026, 0.03, 20),
    };
  }, [detail]);

  useFrame(({ clock }) => {
    if (still) return;
    const t = clock.elapsedTime;
    GEARS.forEach((g, i) => {
      const w = wheels.current[i];
      if (w) w.rotation.z = t * g.spin * SPEED.gears;
    });
    if (balance.current) balance.current.rotation.z = Math.sin(t * 7) * 1.4; // battement
  });

  return (
    <>
      <mesh geometry={parts.plate} material={materials.movement} castShadow receiveShadow />
      {parts.grain.map((g, i) => <mesh key={i} geometry={g} material={materials.polished} />)}
      {GEARS.map((g, i) => (
        <mesh
          key={i}
          ref={(m) => { wheels.current[i] = m; }}
          geometry={parts.gears[i]}
          material={materials.brass}
          position={[...g.p, 0.045 + g.z]}
          castShadow
          receiveShadow
        />
      ))}
      <mesh geometry={parts.bridgeA} material={materials.brushed} position-z={0.02} castShadow receiveShadow />
      <group ref={balance} position={[...BALANCE, 0.055]}>
        <mesh geometry={parts.balanceRim} material={materials.brass} castShadow />
        <mesh geometry={parts.balanceArm} material={materials.brass} castShadow />
        <Instances geometry={parts.balanceScrew} material={materials.brass} matrices={parts.balanceScrews} />
        <mesh geometry={parts.spring} material={materials.blued} />
      </group>
      <Instances geometry={parts.stud} material={materials.polished} matrices={parts.settings} />
      <Instances geometry={parts.stud} material={materials.ruby} matrices={parts.pivots} />
      <Instances geometry={parts.stud} material={materials.blued} matrices={parts.screws} />
    </>
  );
}

type Props = ThreeElements['group'] & { quality: QualitySettings; exploded?: boolean };

/** Montre complète. `exploded` : s'ouvre avec le scroll de la section « montre ». */
export function Watch({ quality, exploded = false, ...group }: Props) {
  const detail = quality.segments;
  const still = useMemo(prefersReducedMotion, []);
  const layers = useRef<Partial<Record<keyof typeof LAYERS, THREE.Group | null>>>({});
  const hour = useRef<THREE.Mesh>(null);
  const minute = useRef<THREE.Mesh>(null);
  const second = useRef<THREE.Mesh>(null);
  const dialTexture = useDialTexture(detail === 1 ? 2048 : 1024);

  const parts = useMemo(() => {
    const seg = Math.round(160 * detail);
    const band = strap(detail);
    const dome = Array.from({ length: 13 }, (_, i) => {
      const r = 0.88 * (1 - i / 12);
      return [r, 0.17 + 0.075 * (1 - (r / 0.88) ** 2)] as [number, number];
    });
    const markers: THREE.Matrix4[] = [];
    for (let i = 0; i < 12; i++) {
      if (i === 6) continue; // place de la petite seconde
      const a = (i / 12) * Math.PI * 2;
      for (const x of i === 0 ? [-0.032, 0.032] : [0]) {
        const m = matrix([0, 0, 0], [0, 0, -a]).multiply(matrix([x, 0.67, 0.018]));
        markers.push(m);
      }
    }
    return {
      band,
      caseRing: turned([[0.84, -0.18], [0.9, -0.18], [1, -0.1], [1, 0.05], [0.96, 0.09], [0.84, 0.09], [0.84, -0.18]], seg),
      back: turned([[0, -0.2], [0.82, -0.2], [0.86, -0.17], [0.86, -0.14], [0, -0.14]], seg),
      bezel: turned([[0.86, 0.09], [0.985, 0.09], [0.975, 0.125], [0.9, 0.19], [0.875, 0.18], [0.86, 0.09]], seg),
      crystal: turned(dome, Math.round(seg / 2)),
      dial: new THREE.CircleGeometry(0.86, seg),
      dialEdge: turned([[0, -0.02], [0.86, -0.02], [0.86, 0]], seg),
      subRing: new THREE.TorusGeometry(0.236, 0.006, 8, Math.round(seg / 2)),
      marker: new THREE.CylinderGeometry(0.019, 0.026, 0.17, 4, 1).rotateY(Math.PI / 4),
      markers,
      lug: lug(),
      lugs: [0, Math.PI].flatMap((r) => [-0.55, 0.55].map((x) => matrix([x, 0, 0], [r, 0, 0]))),
      hourHand: dauphineHand(0.44, 0.095),
      minuteHand: dauphineHand(0.7, 0.075),
      secondHand: dauphineHand(0.18, 0.022),
      hub: new THREE.CylinderGeometry(0.035, 0.035, 0.07, 24).rotateX(Math.PI / 2),
      crown: new THREE.CylinderGeometry(0.105, 0.105, 0.12, 36, 1).rotateZ(Math.PI / 2),
      crownRibs: Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2;
        return matrix([1.09, Math.cos(a) * 0.105, -0.045 + Math.sin(a) * 0.105], [a, 0, 0]);
      }),
      crownRib: new THREE.BoxGeometry(0.11, 0.016, 0.014),
      stitch: new THREE.CapsuleGeometry(0.009, 0.045, 3, 6),
    };
  }, [detail]);

  useFrame(() => {
    if (exploded) {
      // La montre se referme pendant le passage vers la section suivante.
      const progress = scroll.position < 1 ? 0 : scroll.local[1];
      for (const key of Object.keys(LAYERS) as (keyof typeof LAYERS)[]) {
        const { start, travel } = LAYERS[key];
        const layer = layers.current[key];
        if (layer) layer.position.z = smooth(clamp01((progress - start) / LIFT)) * travel;
      }
    }
    // Heure locale du visiteur
    const now = new Date();
    const s = now.getSeconds() + (still ? 0 : now.getMilliseconds() / 1000);
    const m = now.getMinutes() + s / 60;
    const h = (now.getHours() % 12) + m / 60;
    if (hour.current) hour.current.rotation.z = (-h / 12) * Math.PI * 2;
    if (minute.current) minute.current.rotation.z = (-m / 60) * Math.PI * 2;
    if (second.current) second.current.rotation.z = (-s / 60) * Math.PI * 2;
  });

  const layer = (key: keyof typeof LAYERS) => (g: THREE.Group | null) => { layers.current[key] = g; };

  return (
    <group {...group}>
      {/* Boîte et bracelet */}
      <mesh geometry={parts.caseRing} material={materials.brushed} castShadow receiveShadow />
      <mesh geometry={parts.back} material={materials.brushed} receiveShadow />
      <Instances geometry={parts.lug} material={materials.polished} matrices={parts.lugs} />
      <mesh geometry={parts.crown} material={materials.polished} position={[1.09, 0, -0.045]} castShadow />
      <Instances geometry={parts.crownRib} material={materials.polished} matrices={parts.crownRibs} />
      <mesh geometry={parts.band.geometry} material={materials.leather} castShadow receiveShadow />
      <Instances geometry={parts.stitch} material={materials.stitch} matrices={parts.band.stitches} shadows={false} />

      <group ref={layer('movement')}>
        <group position-z={-0.07}>
          <Movement detail={detail} still={still} />
        </group>
      </group>

      <group ref={layer('dial')}>
        <mesh geometry={parts.dial} position-z={0.052} receiveShadow>
          <meshStandardMaterial map={dialTexture} metalness={0.45} roughness={0.42} />
        </mesh>
        <mesh geometry={parts.dialEdge} material={materials.brass} position-z={0.05} castShadow />
        <mesh geometry={parts.subRing} material={materials.polished} position={[0, SUB, 0.054]} />
        <group position-z={0.052}>
          <Instances geometry={parts.marker} material={materials.polished} matrices={parts.markers} />
        </group>
      </group>

      <group ref={layer('hands')}>
        <mesh ref={second} geometry={parts.secondHand} material={materials.blued} position={[0, SUB, 0.075]} castShadow />
        <mesh ref={hour} geometry={parts.hourHand} material={materials.blued} position-z={0.09} castShadow />
        <mesh ref={minute} geometry={parts.minuteHand} material={materials.blued} position-z={0.115} castShadow />
        <mesh geometry={parts.hub} material={materials.polished} position-z={0.11} />
      </group>

      <group ref={layer('crystal')}>
        <mesh geometry={parts.bezel} material={materials.polished} castShadow receiveShadow />
        <mesh geometry={parts.crystal} material={materials.crystal} />
      </group>
    </group>
  );
}
