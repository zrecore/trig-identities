// Test and perf instrumentation. RenderLoop owns rendering (so each frame can be GPU-timed) and feeds the perf
// sampler exposed as window.__perf; SceneProbe publishes a read-only snapshot of what is on screen as
// window.__scene, which the BDD steps read instead of guessing from pixels.

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Box3, GPUTimer, Vector3, type WebGPURenderer } from 'three/webgpu';
import type { AdapterFacts } from '../gpu/capability.ts';
import { equationTexts, equationSpeeches, type View } from '../story/view.ts';
import { chainEquationText } from '../story/explain.ts';
import { useStore } from '../story/store.ts';
import { cameraSnapshot } from './CameraRig.tsx';

/** Frames rendered before the scene counts as ready (pipelines compile on the first; renders are on demand). */
const READY_FRAMES = 1;

/** Perf statistics returned by window.__perf.stop(). */
export interface PerfStats {
  readonly frames: number;
  /** Frame-to-frame intervals (ms). */
  readonly deltas: readonly number[];
  /** GPU time per frame (ms) when timestamp queries are available. */
  readonly gpu: readonly number[];
  /** Long tasks (ms) observed during sampling. */
  readonly longTasks: readonly number[];
}

/** The perf sampler API used by tests/perf. */
export interface PerfApi {
  start(): void;
  stop(): PerfStats;
  readonly timestampQuery: boolean;
}

declare global {
  /** Test and perf hooks published on the window. */
  interface Window {
    __perf?: PerfApi;
    __scene?: Record<string, unknown>;
  }
}

/**
 * Takes over rendering at priority 1: renders each frame itself, timing it on the GPU while sampling, and keeps the
 * loop running continuously while sampling (the normal loop renders only on demand).
 * @returns Nothing visible.
 */
export function RenderLoop() {
  const gl = useThree((s) => s.gl) as unknown as WebGPURenderer;
  const setFrameloop = useThree((s) => s.setFrameloop);
  const sampling = useRef(false);
  const deltas = useRef<number[]>([]);
  const gpu = useRef<number[]>([]);
  const longTasks = useRef<number[]>([]);
  const last = useRef(0);
  const timer = useRef<GPUTimer | null>(null);
  const timestampQuery = (gl as unknown as { hasFeature(name: string): boolean }).hasFeature('timestamp-query');

  useEffect(() => {
    timer.current = timestampQuery ? new GPUTimer(gl) : null;
    let observer: PerformanceObserver | null = null;
    window.__perf = {
      timestampQuery,
      start() {
        deltas.current = [];
        gpu.current = [];
        longTasks.current = [];
        last.current = 0;
        sampling.current = true;
        setFrameloop('always');
        if (
          typeof PerformanceObserver !== 'undefined' &&
          PerformanceObserver.supportedEntryTypes.includes('longtask')
        ) {
          observer = new PerformanceObserver((list) => {
            for (const e of list.getEntries()) longTasks.current.push(e.duration);
          });
          observer.observe({ type: 'longtask' });
        }
      },
      stop() {
        sampling.current = false;
        observer?.disconnect();
        setFrameloop('demand'); // loops request their own frames; nothing else needs a continuous loop
        return {
          frames: deltas.current.length,
          deltas: [...deltas.current],
          gpu: [...gpu.current],
          longTasks: [...longTasks.current],
        };
      },
    };
    return () => {
      delete window.__perf;
    };
  }, [gl, setFrameloop, timestampQuery]);

  useFrame(({ scene, camera }) => {
    const now = performance.now();
    if (sampling.current) {
      if (last.current > 0) deltas.current.push(now - last.current);
      last.current = now;
    }
    const t = sampling.current ? timer.current : null;
    t?.begin();
    gl.render(scene, camera);
    if (t) {
      void t.end().then((r) => {
        if (r && sampling.current) gpu.current.push(r.delta);
      });
    }
  }, 1);
  return null;
}

/**
 * Publishes what the scene shows on window.__scene.
 * @param props - The view and the gate's adapter facts.
 * @returns Nothing visible.
 */
export function SceneProbe({ view, facts }: { view: View; facts: AdapterFacts }) {
  const frames = useRef(0);
  const state = useStore();
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const canvas = useThree((s) => s.gl.domElement);

  // window.__sceneHit(kind, id): screen rectangle (CSS px, page coordinates) of the 3D object whose userData[kind]
  // equals id (kind 'node' for hexagon nodes, 'control' for HUD buttons), so tests can click real 3D targets.
  useEffect(() => {
    const hit = (kind: string, id: string): { x: number; y: number; width: number; height: number } | null => {
      const found = scene
        .getObjectsByProperty('visible', true)
        .find((o) => (o.userData as Record<string, unknown>)[kind] === id);
      if (!found) return null;
      const box = new Box3().setFromObject(found);
      const rect = canvas.getBoundingClientRect();
      const xs: number[] = [];
      const ys: number[] = [];
      for (const x of [box.min.x, box.max.x])
        for (const y of [box.min.y, box.max.y])
          for (const z of [box.min.z, box.max.z]) {
            const p = new Vector3(x, y, z).project(camera);
            xs.push(rect.left + ((p.x + 1) / 2) * rect.width);
            ys.push(rect.top + ((1 - p.y) / 2) * rect.height);
          }
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, width: x1 - x0, height: y1 - y0 };
    };
    (window as unknown as { __sceneHit?: typeof hit }).__sceneHit = hit;
  }, [scene, camera, canvas]);
  useFrame(() => {
    frames.current += 1;
    if (window.__scene) {
      window.__scene['frames'] = frames.current;
      window.__scene['camera'] = { ...cameraSnapshot };
      if (frames.current >= READY_FRAMES) window.__scene['ready'] = true;
    }
  });
  useEffect(() => {
    const pg = view.playground;
    window.__scene = {
      ...(window.__scene ?? {}),
      adapter: facts,
      mode: view.mode,
      tag: view.tag,
      chapter: view.position.chapter,
      step: view.position.step,
      caption: view.caption.map((r) => r.text).join(''),
      labels: view.labels,
      build: view.build,
      nodes: [...view.nodes],
      edges: view.edges.map(([a, b]) => `${a}-${b}`),
      arcs: view.arcs.map((a) => `${a.from}:${a.direction}:${a.steps}`),
      triangles: [...view.triangles],
      equations: equationTexts(view),
      speech: equationSpeeches(view),
      bookletCallout: [...view.bookletCallout],
      quiz: view.quiz,
      theta: state.theta,
      valueMode: state.valueMode,
      reducedMotion: state.reducedMotion,
      announcement: state.announcement,
      focusId: state.focusId,
      pipOpen: state.pipOpen,
      animating: state.animating,
      triangleFocus: view.focus,
      playground: pg
        ? {
            chain: state.playground.chain ? chainEquationText(state.playground.chain) : null,
            resultNode: pg.resultNode,
            result: pg.result,
            rule: pg.explanation?.rule ?? null,
            ruleText: pg.explanation?.ruleText ?? null,
            numericCheck: pg.explanation?.numericCheck ?? null,
            selected: pg.selected,
            op: pg.op,
            triangle: pg.triangle?.id ?? null,
            tiles: pg.tiles,
            verdict: pg.verdict,
          }
        : null,
    };
  }, [view, facts, state]);
  return null;
}
