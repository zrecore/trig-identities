// The app shell: runs the WebGPU capability gate, then lays out the 3D canvas region (keyboard camera controls) and
// the DOM control panel, keeps the URL hash in sync with the shareable state, and voices every change through a
// polite live region.

import { useCallback, useEffect, useState, type KeyboardEvent } from 'react';
import { Provider, InlineAlert, Heading, Content } from '@react-spectrum/s2';
import { runGate, describeFailure, type GateResult } from '../gpu/capability.ts';
import { Scene } from '../scene/Scene.tsx';
import { controlsRef, handleCameraKey } from '../scene/CameraRig.tsx';
import { dispatch, useStore } from '../story/store.ts';
import { fromHash, toHash } from '../story/urlState.ts';
import { narrationText, CHAPTERS } from '../story/chapters.ts';
import { ControlPanel } from './ControlPanel.tsx';
import { WebGPURequired } from './WebGPURequired.tsx';
import { REPO_URL } from '../config/site.ts';

/**
 * Restores state from the URL once and then mirrors state into the hash (replaceState: no history spam).
 * @returns An error message for an unreadable link, or null.
 */
function useUrlSync(): string | null {
  // Parsed once, before the first render, so the error is plain state rather than an effect-driven update.
  const [parsed] = useState(() => fromHash(window.location.hash));
  useEffect(() => {
    if (parsed.ok) dispatch({ type: 'restore', state: parsed.state });
    return useStore.subscribe((s) => {
      const hash = `#${toHash(s)}`;
      if (window.location.hash !== hash) window.history.replaceState(null, '', hash);
    });
  }, [parsed]);
  return parsed.ok ? null : parsed.error;
}

/**
 * Keys on the canvas region: arrows orbit, Shift+arrows pan, +/- zoom, 0 resets, comma/period step the lesson,
 * and in the playground * and / pick the operator.
 * @param e - Key event.
 */
function onCanvasKey(e: KeyboardEvent<HTMLDivElement>): void {
  const s = useStore.getState();
  if (e.key === '0') {
    dispatch({ type: 'camera', pose: 'reset' });
  } else if (e.key === '.' || e.key === 'PageDown') {
    dispatch({ type: 'next' });
  } else if (e.key === ',' || e.key === 'PageUp') {
    dispatch({ type: 'prev' });
  } else if (s.mode === 'playground' && (e.key === '*' || e.key === 'x')) {
    dispatch({ type: 'op', op: 'mul' });
  } else if (s.mode === 'playground' && e.key === '/') {
    dispatch({ type: 'op', op: 'div' });
  } else if (s.mode === 'playground' && (e.key === 'p' || e.key === 'm')) {
    // + and − already zoom the camera, so p (plus) and m (minus) choose those operators.
    dispatch({ type: 'op', op: e.key === 'p' ? 'add' : 'sub' });
  } else if (!(controlsRef.current && handleCameraKey(controlsRef.current, e.nativeEvent))) {
    return;
  }
  e.preventDefault();
}

/**
 * The application.
 * @returns The page.
 */
export function App() {
  const [gate, setGate] = useState<GateResult | null>(null);
  const [rendererError, setRendererError] = useState<string | null>(null);
  const announcement = useStore((s) => s.announcement);
  const chapter = useStore((s) => s.chapter);
  const step = useStore((s) => s.step);
  const mode = useStore((s) => s.mode);
  const linkError = useUrlSync();

  const launch = useCallback(() => {
    void runGate(typeof navigator !== 'undefined' ? navigator.gpu : undefined).then((g) => {
      setGate(g);
      if (g.ok) {
        void g.device.lost.then((info) => {
          if (info.reason !== 'destroyed')
            setRendererError(`The graphics device was lost (${info.message || info.reason}).`);
        });
      }
    });
  }, []);
  useEffect(launch, [launch]);
  const retry = useCallback(() => {
    setGate(null);
    setRendererError(null);
    launch();
  }, [launch]);
  const onRendererError = useCallback((e: Error) => setRendererError(e.message), []);

  const description = mode === 'lesson' ? narrationText(CHAPTERS[chapter]!.steps[step]!) : 'Playground';

  return (
    <Provider colorScheme="dark" background="base">
      <a className="skip-link" href="#controls">
        Skip to controls
      </a>
      {gate !== null && !gate.ok ? (
        <WebGPURequired reason={describeFailure(gate)} onRetry={retry} />
      ) : rendererError ? (
        <WebGPURequired reason={rendererError} onRetry={retry} />
      ) : (
        <div className="app">
          <header className="app-header">
            <h1 style={{ margin: 0, fontSize: 20, color: 'var(--ink)' }}>Trig identities: the magic hexagon</h1>
            <a className="repo-link" href={REPO_URL} target="_blank" rel="noopener noreferrer">
              Source on GitHub<span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          </header>
          <main className="app-main" id="main">
            {/* A keyboard-operable 3D viewport (arrows orbit, +/- zoom): role="application" passes keys through to it,
                which jsx-a11y does not model as interactive. */}
            {/* eslint-disable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex */}
            <div
              className="canvas-region"
              tabIndex={0}
              role="application"
              aria-roledescription="3D view"
              aria-label="3D hexagon. Arrow keys rotate, Shift and arrow keys pan, plus and minus zoom, 0 resets the view, comma and period change step; in the playground, star, slash, p and m choose times, divide, plus and minus."
              aria-describedby="scene-description"
              onKeyDown={onCanvasKey}
              data-testid="canvas-region"
            >
              {/* eslint-enable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex */}
              <p id="scene-description" className="visually-hidden">
                {description}
              </p>
              {gate === null ? (
                <p style={{ color: 'var(--ink)', padding: 16 }}>Starting WebGPU…</p>
              ) : (
                <Scene gate={gate} onRendererError={onRendererError} />
              )}
            </div>
            <ControlPanel />
          </main>
          {linkError && (
            <InlineAlert variant="notice">
              <Heading>Link not understood</Heading>
              <Content>{linkError} Starting from the beginning instead.</Content>
            </InlineAlert>
          )}
        </div>
      )}
      <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true" data-testid="live-region">
        {announcement}
      </div>
    </Provider>
  );
}
