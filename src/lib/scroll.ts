import { useEffect } from 'react';
import { SECTIONS, SPEED } from '../config';
import { prefersReducedMotion } from './device';

/**
 * État du scroll, lu à chaque image par la scène (hors de React, donc sans re-rendu).
 *  position : 0 = section 0, 1 = section 1 ; fractionnaire entre deux sections
 *  local[i] : avancement de 0 à 1 à l'intérieur de la section i
 */
export const scroll = { position: 0, local: SECTIONS.map(() => 0) };

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (v: number) => v * v * (3 - 2 * v);

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const backgrounds = SECTIONS.map((s) => rgb(s.bg));

function measure() {
  return SECTIONS.map(({ id }) => {
    const el = document.getElementById(id)!;
    const start = el.offsetTop;
    return { el, start, end: start + el.offsetHeight - window.innerHeight };
  });
}

/** Lit le scroll, l'adoucit, puis met à jour `scroll`, le fond et l'opacité des textes. */
export function useScroll(onSection: (index: number) => void) {
  useEffect(() => {
    let marks = measure();
    let y = window.scrollY;
    let last = performance.now();
    let applied = NaN;
    let active = -1;
    let raf = 0;
    const instant = prefersReducedMotion();

    const apply = () => {
      let position = marks.length - 1;
      for (let i = 0; i < marks.length; i++) {
        const { start, end } = marks[i];
        scroll.local[i] = clamp01((y - start) / Math.max(1, end - start));
        if (y <= end) {
          const before = i === 0 ? 0 : marks[i - 1].end;
          position = y >= start || i === 0 ? i : i - 1 + clamp01((y - before) / (start - before));
          for (let j = i + 1; j < marks.length; j++) scroll.local[j] = 0;
          break;
        }
      }
      scroll.position = position;

      const a = Math.floor(position);
      const b = Math.min(a + 1, marks.length - 1);
      const t = smooth(position - a);
      const c = backgrounds[a].map((v, k) => Math.round(v + (backgrounds[b][k] - v) * t));
      document.documentElement.style.backgroundColor = `rgb(${c.join(',')})`;

      // Le texte s'efface pendant la transition : il reste lisible sur son propre fond.
      marks.forEach(({ el }, i) => {
        el.style.setProperty('--reveal', String(clamp01(1.25 - Math.abs(position - i) * 2.8)));
        el.style.setProperty('--local', scroll.local[i].toFixed(3));
      });

      const nearest = Math.round(position);
      if (nearest !== active) onSection((active = nearest));
    };

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const target = window.scrollY;
      y = instant || Math.abs(target - y) < 0.3 ? target : y + (target - y) * (1 - Math.exp(-SPEED.scrollSmoothing * dt));
      if (y !== applied) {
        apply();
        applied = y;
      }
      raf = requestAnimationFrame(tick);
    };

    const remeasure = () => {
      marks = measure();
      applied = NaN;
    };
    const observer = new ResizeObserver(remeasure);
    observer.observe(document.body);
    window.addEventListener('resize', remeasure);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('resize', remeasure);
    };
  }, [onSection]);
}
