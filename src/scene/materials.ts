import * as THREE from 'three';
import { COLORS, GEMS, METALS } from '../config';

/** Matériaux partagés par toutes les pièces : changer une couleur ici la change partout. */
const metalMaterial = (color: string, roughness: number) =>
  new THREE.MeshStandardMaterial({ color, metalness: 1, roughness, side: THREE.DoubleSide });

export const materials = {
  polished: metalMaterial(METALS.jaune.color, 0.12),
  brushed: metalMaterial(METALS.jaune.color, 0.36),
  gold: metalMaterial(COLORS.watchGold, 0.14),
  goldTextured: metalMaterial(COLORS.watchGold, 0.4),
  silver: metalMaterial(COLORS.watchSilver, 0.16),
  enamel: new THREE.MeshStandardMaterial({ color: '#0c0c0e', roughness: 0.35 }),
  circuit: new THREE.MeshStandardMaterial({ color: '#0f4a34', roughness: 0.5 }),
  copper: metalMaterial('#c8733c', 0.35),
  movement: metalMaterial('#b9bdbc', 0.38),
  brass: metalMaterial('#d2a659', 0.3),
  plinth: new THREE.MeshStandardMaterial({ color: COLORS.plinth, roughness: 0.85, envMapIntensity: 0.6 }),
  crystal: new THREE.MeshPhysicalMaterial({
    color: '#ffffff', roughness: 0.02, transparent: true, opacity: 0.06, depthWrite: false,
  }),
  pearl: new THREE.MeshPhysicalMaterial({
    color: COLORS.pearl, roughness: 0.24, clearcoat: 0.7, clearcoatRoughness: 0.15,
    iridescence: 0.5, iridescenceIOR: 1.6, iridescenceThicknessMinimum: 120, iridescenceThicknessMaximum: 420, envMapIntensity: 0.75,
  }),
  // Pierre simple : petites pierres du pavage, et grande pierre en qualité `low`
  gemSimple: new THREE.MeshPhysicalMaterial({
    color: GEMS.saphir.color, metalness: 0.55, roughness: 0.03, clearcoat: 1, flatShading: true, envMapIntensity: 1.8,
  }),
  pave: new THREE.MeshPhysicalMaterial({
    color: '#eef3f8', metalness: 0.9, roughness: 0.05, flatShading: true, envMapIntensity: 1.5, vertexColors: true,
  }),
};
