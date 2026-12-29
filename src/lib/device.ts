import type { QualityId } from '../config';

export type RenderMode = QualityId | 'fallback';

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function hasWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext(); // libère le contexte de test
    return true;
  } catch {
    return false;
  }
}

/** Choisit le rendu. Pour tester : ?mode=high, ?mode=low ou ?mode=fallback */
export function detectMode(): RenderMode {
  const forced = new URLSearchParams(location.search).get('mode');
  if (forced === 'fallback' || !hasWebGL()) return 'fallback';
  if (forced === 'high' || forced === 'low') return forced;
  const mobile = window.matchMedia('(pointer: coarse), (max-width: 760px)').matches;
  return mobile || (navigator.hardwareConcurrency ?? 8) <= 4 ? 'low' : 'high';
}
