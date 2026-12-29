import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { COLORS, SPEED } from '../config';
import { rigTarget } from './CameraRig';

/** Poussière en suspension. Le nombre de grains dépend de la qualité (config.ts). */
export function Dust({ count, still }: { count: number; still: boolean }) {
  const ref = useRef<THREE.Points>(null);
  const box = 9; // taille du nuage autour de la caméra

  const [geometry, seeds] = useMemo(() => {
    const seeds = new Float32Array(count * 3).map(() => Math.random() * box);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    return [g, seeds];
  }, [count]);

  const sprite = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d')!;
    const fade = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    fade.addColorStop(0, '#fff');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  }, []);

  useFrame(({ clock }) => {
    const attr = geometry.attributes.position as THREE.BufferAttribute;
    const drift = still ? 0 : clock.elapsedTime * SPEED.dust;
    // Le nuage se replie sur lui-même : il entoure la caméra partout sur le parcours.
    const wrap = (v: number, c: number) => THREE.MathUtils.euclideanModulo(v - c, box) - box / 2 + c;
    for (let i = 0; i < count; i++) {
      attr.setXYZ(
        i,
        wrap(seeds[i * 3] + Math.sin(drift * 2 + i) * 0.3, rigTarget.x),
        wrap(seeds[i * 3 + 1] - drift * (0.6 + (i % 5) * 0.2), rigTarget.y),
        wrap(seeds[i * 3 + 2], rigTarget.z),
      );
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={ref} geometry={geometry} frustumCulled={false}>
      <pointsMaterial map={sprite} color={COLORS.dust} size={0.035} transparent opacity={0.55} depthWrite={false} />
    </points>
  );
}
