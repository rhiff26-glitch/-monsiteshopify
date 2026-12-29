import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';

interface Props {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  matrices: THREE.Matrix4[];
  shadows?: boolean;
}

/** Répète une même forme en un seul appel de dessin (perles, index, coutures…). */
export function Instances({ geometry, material, matrices, shadows = true }: Props) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    matrices.forEach((m, i) => ref.current!.setMatrixAt(i, m));
    ref.current!.instanceMatrix.needsUpdate = true;
    ref.current!.computeBoundingSphere();
  }, [matrices]);
  return (
    <instancedMesh ref={ref} args={[geometry, material, matrices.length]} castShadow={shadows} receiveShadow={shadows} />
  );
}

/** Raccourci : position, rotation (radians), échelle. */
export const matrix = (
  p: [number, number, number],
  r: [number, number, number] = [0, 0, 0],
  s: number | [number, number, number] = 1,
) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
    typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s),
  );
