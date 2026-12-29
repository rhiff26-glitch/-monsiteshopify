import { useFrame, useThree } from '@react-three/fiber';
import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import type { QualitySettings } from '../config';
import { rigTarget } from './CameraRig';

// Panneaux du studio : ce sont eux que l'on voit se refléter dans le métal.
// position, taille [l, h], intensité, couleur
const PANELS: [[number, number, number], [number, number], number, string][] = [
  [[0, 9, 2], [9, 6], 5, '#ffffff'], // plafond
  [[-8, 2, 5], [2.4, 11], 7, '#fff4e4'], // bande gauche, chaude
  [[8, 1, 4], [1.6, 11], 6, '#e6f1ff'], // bande droite, froide
  [[3, 5, 9], [4, 2.5], 4, '#ffffff'], // face
  [[0, 2, -9], [11, 1.6], 4, '#ffffff'], // contre-jour
  [[0, -8, 0], [6, 6], 0.7, '#ffe9d8'], // rebond du sol
];

function buildStudio() {
  const studio = new THREE.Scene();
  const room = new THREE.Mesh(
    new THREE.SphereGeometry(20, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying float h; void main(){ gl_FragColor = vec4(mix(vec3(.10,.09,.09), vec3(.50,.54,.56), smoothstep(-.6, .8, h)), 1.); }',
    }),
  );
  studio.add(room);
  for (const [position, size, intensity, color] of PANELS) {
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    material.color.set(color).multiplyScalar(intensity);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(...size), material);
    panel.position.set(...position);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  }
  return studio;
}

const StudioContext = createContext<THREE.CubeTexture | null>(null);
/** Carte de réflexion du studio, utilisée par les pierres. */
export const useStudio = () => useContext(StudioContext);

export function Lighting({ quality, children }: { quality: QualitySettings; children: ReactNode }) {
  const { gl, scene } = useThree();
  const light = useRef<THREE.DirectionalLight>(null);

  // Le studio est photographié une seule fois : aucun fichier HDR à télécharger.
  const target = useMemo(() => {
    const studio = buildStudio();
    const rt = new THREE.WebGLCubeRenderTarget(quality.envSize, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    new THREE.CubeCamera(0.1, 50, rt).update(gl, studio);
    studio.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    return rt;
  }, [gl, quality.envSize]);

  useEffect(() => {
    scene.environment = target.texture;
    return () => {
      scene.environment = null;
    };
  }, [scene, target]);

  // La lumière suit la caméra de pièce en pièce : une seule carte d'ombre suffit.
  useFrame(() => {
    const l = light.current;
    if (!l) return;
    l.target.position.copy(rigTarget);
    l.position.copy(rigTarget).add(LIGHT_OFFSET);
    l.target.updateMatrixWorld();
  });

  return (
    <StudioContext.Provider value={target.texture}>
      <directionalLight
        ref={light}
        intensity={1.6}
        color="#fff3e2"
        castShadow={quality.shadows}
        shadow-mapSize={[quality.shadowMap || 512, quality.shadowMap || 512]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.012}
        shadow-radius={5}
      >
        <orthographicCamera attach="shadow-camera" args={[-4.5, 4.5, 4.5, -4.5, 1, 20]} />
      </directionalLight>
      {children}
    </StudioContext.Provider>
  );
}

const LIGHT_OFFSET = new THREE.Vector3(-3.2, 6, 6.5);
