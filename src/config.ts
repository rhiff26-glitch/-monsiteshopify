/**
 * Tous les réglages faciles à modifier sont ici :
 * couleurs, vitesses, caméra, qualité, lien vers la boutique.
 */

export const STORE_URL = 'https://jdkg-2.myshopify.com/collections/all';

// --- Sections : l'ordre doit suivre celui de <Sections /> -------------------
// bg = fond de l'écran, ink = couleur du texte
export const SECTIONS = [
  { id: 'accueil', nav: '', bg: '#a9bcbc', ink: '#14211f' },
  { id: 'montre', nav: 'La montre', bg: '#12383a', ink: '#eef2ee' },
  { id: 'bague', nav: 'La bague', bg: '#e0a48d', ink: '#2a1310' },
  { id: 'collier', nav: 'Le collier', bg: '#4a1b30', ink: '#f8ece8' },
  { id: 'vitrine', nav: 'La vitrine', bg: '#a9bcbc', ink: '#14211f' },
] as const;

// --- Métaux et pierres proposés dans l'interface ----------------------------
export const METALS = {
  jaune: { label: 'Or jaune', color: '#e2b45c' },
  rose: { label: 'Or rose', color: '#dc9a80' },
  acier: { label: 'Acier', color: '#c9ced1' },
} as const;
export type MetalId = keyof typeof METALS;

// --- Montres : les modèles de la boutique ------------------------------------
// kind : 'strass' (bicolore sertie, chiffres romains) ou 'chrono' (dorée, trois compteurs)
// rim : contour de la pastille, argent ou or selon le modèle
export type WatchKind = 'strass' | 'chrono';
export const WATCHES = {
  strassRouge: { label: 'Strass rouge', color: '#a30d1c', kind: 'strass', rim: '#e9edf0' },
  strassVert: { label: 'Strass vert', color: '#0b6a3c', kind: 'strass', rim: '#e9edf0' },
  strassNoir: { label: 'Strass noir', color: '#1b1b1f', kind: 'strass', rim: '#e9edf0' },
  genevaBleu: { label: 'Geneva bleue', color: '#1c2f9c', kind: 'chrono', rim: '#e3b23f' },
  genevaNoir: { label: 'Geneva noire', color: '#2a2a2c', kind: 'chrono', rim: '#e3b23f' },
} as const satisfies Record<string, { label: string; color: string; kind: WatchKind; rim: string }>;
export type WatchId = keyof typeof WATCHES;

export const GEMS = {
  saphir: { label: 'Saphir', color: '#3f6fe0' },
  emeraude: { label: 'Émeraude', color: '#22b57c' },
  rubis: { label: 'Rubis', color: '#e5284f' },
  diamant: { label: 'Diamant', color: '#ffffff' },
} as const;
export type GemId = keyof typeof GEMS;

export const COLORS = {
  watchGold: '#e3b23f', // parties dorées des montres
  watchSilver: '#cfd3d6', // parties argentées des montres
  pearl: '#f5ebe1',
  plinth: '#c3d0ce', // socles de la vitrine finale
  dust: '#ffffff',
};

// --- Vitesses ---------------------------------------------------------------
export const SPEED = {
  scrollSmoothing: 6, // plus grand = la caméra colle davantage au scroll
  sway: 0.35, // balancement des pièces
  swayAngle: 0.16, // amplitude du balancement (radians)
  gears: 0.5, // rotation des rouages
  dust: 0.05, // dérive des particules
  colorChange: 5, // fondu lors d'un changement de métal ou de pierre
};

// --- Position des pièces dans le monde : empilées, la caméra descend --------
export const PLACES = {
  watch: [0, 0, 0],
  ring: [0, -11, 0],
  necklace: [0, -22, 0],
  showcase: [0, -34, 0],
} as const;

// --- Caméra -----------------------------------------------------------------
// Une vue par section, de `from` (début) à `to` (fin de la section).
// yaw/pitch en degrés autour de la cible, dist = éloignement.
// settle (0 à 1) : la caméra atteint `to` avant la fin de la section, puis s'y tient.
export interface View {
  target: readonly [number, number, number];
  yaw: number;
  pitch: number;
  dist: number;
  wide?: number; // recul supplémentaire sur mobile, pour les vues larges (1 = aucun)
}
const at = (p: readonly number[], dx = 0, dy = 0, dz = 0) =>
  [p[0] + dx, p[1] + dy, p[2] + dz] as const;

export const CAMERA = {
  fov: 28,
  parallax: 4, // degrés de rotation suivant la souris (0 = désactivé)
  // Décalage de la pièce pour laisser la place au texte (fraction de l'écran)
  shiftDesktop: 0.2, // vers la droite
  shiftMobile: 0.2, // vers le haut
  views: [
    { from: { target: at(PLACES.watch, 0, 0, -0.5), yaw: -24, pitch: 12, dist: 9.2 },
      to: { target: at(PLACES.watch, 0, 0, -0.4), yaw: -14, pitch: 8, dist: 8.6 } },
    { from: { target: at(PLACES.watch, 0, 0, 0), yaw: 8, pitch: 8, dist: 9 },
      to: { target: at(PLACES.watch, 0, 0, 1.0), yaw: 58, pitch: 16, dist: 11.6, wide: 1.35 }, settle: 0.3 },
    { from: { target: at(PLACES.ring, 0, 0.25, 0), yaw: -32, pitch: 24, dist: 8.4 },
      to: { target: at(PLACES.ring, 0, 0.75, 0), yaw: 28, pitch: 36, dist: 6.5 } },
    { from: { target: at(PLACES.necklace, 0, -0.25, 0), yaw: -18, pitch: 6, dist: 11 },
      to: { target: at(PLACES.necklace, 0, -0.45, 0), yaw: 22, pitch: 2, dist: 9.6 } },
    { from: { target: at(PLACES.showcase, 0, 0.1, 0), yaw: -10, pitch: 12, dist: 14, wide: 1.35 },
      to: { target: at(PLACES.showcase, 0, 0.1, 0), yaw: 8, pitch: 10, dist: 13.4, wide: 1.4 } },
  ] as { from: View; to: View; settle?: number }[],
};

// --- Qualité : `low` est choisi sur mobile et petites machines --------------
export const QUALITY = {
  high: { dpr: [1, 2] as [number, number], shadows: true, shadowMap: 2048, dust: 220, refraction: true, envSize: 512, segments: 1 },
  low: { dpr: [1, 1.5] as [number, number], shadows: false, shadowMap: 0, dust: 50, refraction: false, envSize: 256, segments: 0.5 },
};
export type QualityId = keyof typeof QUALITY;
export type QualitySettings = (typeof QUALITY)[QualityId];
