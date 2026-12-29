import { Component, lazy, Suspense, useCallback, useState, type ReactNode } from 'react';
import type { GemId, MetalId, WatchId } from './config';
import { detectMode } from './lib/device';
import { useScroll } from './lib/scroll';
import { Fallback } from './ui/Fallback';
import { Hud } from './ui/Hud';
import { Sections } from './ui/Sections';

// three.js n'est téléchargé que si la 3D est réellement utilisée.
const Experience = lazy(() => import('./scene/Experience'));

/** Si la scène plante, le reste du site continue avec les illustrations. */
class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function App() {
  const [mode, setMode] = useState(detectMode);
  const [metal, setMetal] = useState<MetalId>('jaune');
  const [gem, setGem] = useState<GemId>('saphir');
  const [watch, setWatch] = useState<WatchId>('strassRouge');
  const [section, setSection] = useState(0);
  const showFallback = useCallback(() => setMode('fallback'), []);
  useScroll(setSection);

  return (
    <>
      <div className="stage" aria-hidden="true">
        {mode === 'fallback' ? (
          <Fallback section={section} watch={watch} metal={metal} gem={gem} />
        ) : (
          <SceneBoundary onError={showFallback}>
            <Suspense fallback={null}>
              <Experience quality={mode} watch={watch} metal={metal} gem={gem} onContextLost={showFallback} />
            </Suspense>
          </SceneBoundary>
        )}
      </div>
      <Hud section={section} metal={metal} onMetal={setMetal} watch={watch} onWatch={setWatch} />
      <Sections watch={watch} gem={gem} onGem={setGem} />
    </>
  );
}
