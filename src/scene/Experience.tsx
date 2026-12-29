import { Canvas } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { CAMERA, QUALITY, type GemId, type MetalId, type QualityId, type WatchId } from '../config';
import { prefersReducedMotion } from '../lib/device';
import { CameraRig } from './CameraRig';
import { Dust } from './Dust';
import { Lighting } from './Lighting';
import { Pieces } from './Pieces';

interface Props {
  quality: QualityId;
  watch: WatchId;
  metal: MetalId;
  gem: GemId;
  onContextLost: () => void;
}

export default function Experience({ quality, watch, metal, gem, onContextLost }: Props) {
  const settings = QUALITY[quality];
  const still = useMemo(prefersReducedMotion, []);
  return (
    <Canvas
      dpr={settings.dpr}
      shadows={settings.shadows ? { type: THREE.PCFShadowMap } : false}
      camera={{ fov: CAMERA.fov, near: 0.5, far: 60 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMappingExposure = 0.95; // luminosité générale
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          // R3F libère le contexte au démontage : on ne réagit que si le canvas est encore affiché.
          e.preventDefault();
          if (gl.domElement.isConnected) onContextLost();
        });
      }}
    >
      <CameraRig />
      <Lighting quality={settings}>
        <Pieces watch={watch} metal={metal} gem={gem} quality={settings} />
      </Lighting>
      <Dust count={settings.dust} still={still} />
    </Canvas>
  );
}
