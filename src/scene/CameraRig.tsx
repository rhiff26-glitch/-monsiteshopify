import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CAMERA, type View } from '../config';
import { prefersReducedMotion } from '../lib/device';
import { clamp01, scroll, smooth } from '../lib/scroll';

/** Point regardé par la caméra, partagé avec la lumière. */
export const rigTarget = new THREE.Vector3();

const mix = THREE.MathUtils.lerp;
const rad = THREE.MathUtils.degToRad;

function blend(a: View, b: View, t: number): View {
  return {
    target: [0, 1, 2].map((i) => mix(a.target[i], b.target[i], t)) as [number, number, number],
    yaw: mix(a.yaw, b.yaw, t),
    pitch: mix(a.pitch, b.pitch, t),
    dist: mix(a.dist, b.dist, t),
    wide: mix(a.wide ?? 1, b.wide ?? 1, t),
  };
}

/** Vue courante : à l'intérieur d'une section, ou entre deux sections. */
function currentView(): View {
  const views = CAMERA.views;
  const i = Math.min(Math.floor(scroll.position), views.length - 1);
  const t = scroll.position - i;
  if (t === 0 || i === views.length - 1) {
    const { from, to, settle } = views[i];
    const local = scroll.local[i];
    return blend(from, to, settle ? smooth(clamp01(local / settle)) : local);
  }
  return blend(views[i].to, views[i + 1].from, smooth(t));
}

export function CameraRig() {
  const pointer = useRef({ x: 0, y: 0, sx: 0, sy: 0 });

  useEffect(() => {
    if (prefersReducedMotion() || !window.matchMedia('(pointer: fine)').matches) return;
    const move = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, []);

  useFrame(({ camera, size }, dt) => {
    const p = pointer.current;
    p.sx = THREE.MathUtils.damp(p.sx, p.x, 3, dt);
    p.sy = THREE.MathUtils.damp(p.sy, p.y, 3, dt);

    const view = currentView();
    const aspect = size.width / size.height;
    const portrait = aspect < 1 || size.width <= 760;
    // Écran étroit : on recule pour que la pièce tienne en largeur.
    const dist = view.dist * (portrait ? Math.max(1.3, 0.8 / aspect) * (view.wide ?? 1) : Math.max(1, 1.5 / aspect));
    const yaw = rad(view.yaw + p.sx * CAMERA.parallax);
    const pitch = rad(view.pitch + p.sy * CAMERA.parallax * 0.5);

    rigTarget.set(...view.target);
    camera.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(dist)
      .add(rigTarget);
    camera.lookAt(rigTarget);

    // Décale l'image, sans déformer la perspective, pour dégager la place du texte.
    const { width: w, height: h } = size;
    (camera as THREE.PerspectiveCamera).setViewOffset(
      w, h,
      portrait ? 0 : -w * CAMERA.shiftDesktop,
      portrait ? h * CAMERA.shiftMobile : 0,
      w, h,
    );
  });

  return null;
}
