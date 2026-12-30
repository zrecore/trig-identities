// The 3D scene: the WebGPU canvas on the gate's device, lights, camera rig, hexagon, overlays, playground layer, HUD
// and probes. Renders on demand (a frame only when something changes) to keep the shared GPU free.

import './three.ts';
import { Canvas } from '@react-three/fiber';
import { useMemo } from 'react';
import type { GateSuccess } from '../gpu/capability.ts';
import { rendererFactory } from '../gpu/renderer.ts';
import { BACKGROUND } from '../config/palette.ts';
import {
  AMBIENT_INTENSITY,
  CAMERA_FAR,
  CAMERA_FOV,
  CAMERA_NEAR,
  KEY_LIGHT_INTENSITY,
  KEY_LIGHT_POSITION,
  MAX_DISTANCE,
} from '../config/scene.ts';
import { MAX_DPR } from '../config/gpu.ts';
import { useStore } from '../story/store.ts';
import { deriveView, type View } from '../story/view.ts';
import { CameraRig } from './CameraRig.tsx';
import { Hexagon } from './Hexagon.tsx';
import { Overlay } from './Overlay.tsx';
import { PlaygroundLayer } from './PlaygroundLayer.tsx';
import { Hud } from './Hud.tsx';
import { RenderLoop, SceneProbe } from './Probes.tsx';
import { LoopDriver } from './loop.ts';

/**
 * Whether anything in a view animates on the loop (edges, arcs, prisms, pulsing corners, the set-up drawing, or a
 * playground hop); a still view requests no frames at all.
 * @param v - View.
 * @returns True when the loop has something to move.
 */
function hasAnimation(v: View): boolean {
  if (v.playground) return v.playground.path.length > 1 || v.triangles.length > 0;
  return (
    v.edges.length > 0 || v.arcs.length > 0 || v.triangles.length > 0 || v.nodes.length > 0 || v.position.chapter === 0
  );
}

/**
 * Scene contents (inside the canvas).
 * @param props - Gate facts for the probe.
 * @returns The scene graph.
 */
function Contents({ gate }: { gate: GateSuccess }) {
  const state = useStore();
  const view = useMemo(() => deriveView(state), [state]);
  // The loop restarts whenever what it animates changes: the lesson step, or the playground chain and triangle.
  const loopKey =
    view.mode === 'lesson'
      ? `l${state.chapter}.${state.step}`
      : `p${JSON.stringify(state.playground.chain)}${state.playground.triangle}`;
  return (
    <>
      <color attach="background" args={[BACKGROUND]} />
      <ambientLight intensity={AMBIENT_INTENSITY} />
      <directionalLight position={KEY_LIGHT_POSITION} intensity={KEY_LIGHT_INTENSITY} />
      <CameraRig />
      <Hexagon view={view} theta={state.theta} valueMode={state.valueMode} />
      <Overlay view={view} />
      {view.playground && <PlaygroundLayer pg={view.playground} />}
      <Hud view={view} />
      <LoopDriver contentKey={loopKey} animated={hasAnimation(view)} />
      <RenderLoop />
      <SceneProbe view={view} facts={gate.facts} />
    </>
  );
}

/**
 * The canvas.
 * @param props - The successful gate and a failure callback for renderer errors.
 * @returns The canvas element.
 */
export function Scene({ gate, onRendererError }: { gate: GateSuccess; onRendererError: (e: Error) => void }) {
  const gl = useMemo(() => rendererFactory(gate.device, onRendererError), [gate.device, onRendererError]);
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, MAX_DPR]}
      camera={{ fov: CAMERA_FOV, near: CAMERA_NEAR, far: CAMERA_FAR, position: [0, 0, MAX_DISTANCE] }}
      gl={gl as never}
      aria-hidden="true"
    >
      <Contents gate={gate} />
    </Canvas>
  );
}
