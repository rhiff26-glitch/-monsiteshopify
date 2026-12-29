import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { gear, turned } from '../../geometry';
import { materials } from '../../materials';
import { Instances, matrix } from '../Instances';

// Rouages : position, rayon, dents, tours par minute
const GEARS: { p: [number, number]; r: number; teeth: number; rpm: number }[] = [
  { p: [0, 0], r: 0.21, teeth: 36, rpm: 1 },
  { p: [0.3, 0.24], r: 0.2, teeth: 34, rpm: -1.06 },
  { p: [0.5, -0.09], r: 0.17, teeth: 28, rpm: 1.27 },
];

/** Mouvement à quartz (représentation simplifiée) : pile, circuit, bobine et rouages. */
export function QuartzMovement({ segments, still }: { segments: number; still: boolean }) {
  const wheels = useRef<(THREE.Mesh | null)[]>([]);
  const parts = useMemo(() => {
    const flat = Math.PI / 2;
    const board = new THREE.Shape();
    board.absarc(0, 0, 0.76, Math.PI * 1.02, Math.PI * 1.82, false);
    board.absarc(0, 0, 0.3, Math.PI * 1.75, Math.PI * 1.08, true);
    board.closePath();
    const screws: [number, number][] = [[-0.62, -0.28], [0.56, -0.44], [0.62, 0.32], [0.05, 0.7], [-0.72, 0.12]];
    return {
      plate: turned([[0, -0.05], [0.82, -0.05], [0.82, 0], [0, 0]], segments),
      board: new THREE.ExtrudeGeometry(board, { depth: 0.025, bevelEnabled: false, curveSegments: 40 }),
      battery: turned([[0, 0], [0.29, 0], [0.29, 0.07], [0.27, 0.085], [0.2, 0.085], [0.195, 0.078], [0, 0.078]], segments),
      plus: [matrix([0, 0, 0], [0, 0, 0], [0.12, 0.022, 0.006]), matrix([0, 0, 0], [0, 0, 0], [0.022, 0.12, 0.006])],
      unit: new THREE.BoxGeometry(1, 1, 1),
      gears: GEARS.map((g) => gear(g.r, g.teeth, 5)),
      coil: new THREE.CylinderGeometry(0.055, 0.055, 0.36, 24).rotateZ(flat),
      turns: Array.from({ length: 22 }, (_, i) => matrix([-0.168 + i * 0.016, 0, 0], [0, flat, 0])),
      turnRing: new THREE.TorusGeometry(0.056, 0.007, 6, 24),
      quartz: new THREE.CapsuleGeometry(0.045, 0.16, 6, 16),
      chip: matrix([0.3, -0.5, 0.035], [0, 0, 0.5], [0.13, 0.13, 0.03]),
      stud: new THREE.CylinderGeometry(0.03, 0.03, 0.03, 20).rotateX(flat),
      screws: screws.map(([x, y]) => matrix([x, y, 0.03])),
      pivots: GEARS.map(({ p }) => matrix([p[0], p[1], 0.075], [0, 0, 0], 0.8)),
    };
  }, [segments]);

  useFrame(() => {
    if (still) return;
    const minutes = Math.floor(Date.now() / 1000) / 60; // un pas par seconde
    GEARS.forEach((g, i) => {
      const w = wheels.current[i];
      if (w) w.rotation.z = -((minutes * g.rpm) % 1) * Math.PI * 2;
    });
  });

  return (
    <group position-z={-0.07}>
      <mesh geometry={parts.plate} material={materials.movement} castShadow receiveShadow />
      <mesh geometry={parts.board} material={materials.circuit} receiveShadow />
      <Instances geometry={parts.unit} material={materials.enamel} matrices={[parts.chip]} />
      <group position={[-0.38, 0.34, 0]}>
        <mesh geometry={parts.battery} material={materials.silver} castShadow receiveShadow />
        <group position-z={0.08}>
          <Instances geometry={parts.unit} material={materials.enamel} matrices={parts.plus} shadows={false} />
        </group>
      </group>
      <group position={[0, -0.52, 0.04]}>
        <mesh geometry={parts.coil} material={materials.copper} castShadow />
        <Instances geometry={parts.turnRing} material={materials.copper} matrices={parts.turns} />
      </group>
      <mesh geometry={parts.quartz} material={materials.silver} position={[-0.42, -0.36, 0.06]} rotation-z={0.8} castShadow />
      {GEARS.map((g, i) => (
        <mesh key={i} ref={(m) => { wheels.current[i] = m; }} geometry={parts.gears[i]} material={materials.brass}
          position={[...g.p, 0.045 + (i % 2) * 0.014]} castShadow receiveShadow />
      ))}
      <Instances geometry={parts.stud} material={materials.silver} matrices={[...parts.screws, ...parts.pivots]} />
    </group>
  );
}
