// The camera: free orbit / pan / zoom (mouse, touch, keyboard), framing that refits on every resize, and tweens to
// the authored pose each lesson step asks for (cuts instead of tweens under reduced motion).

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { PerspectiveCamera, Spherical, Vector3 } from 'three/webgpu';
import {
  CAMERA_TWEEN_MS,
  CONTENT_CENTER_Y,
  KEY_ORBIT_STEP,
  KEY_PAN_STEP,
  KEY_ZOOM_FACTOR,
  MAX_DISTANCE,
  MAX_POLAR,
  MIN_DISTANCE,
  MIN_POLAR,
} from '../config/scene.ts';
import { useStore } from '../story/store.ts';
import { fitDistance, poseOffset, POSES } from './cameraFit.ts';
import { ease as smoothstep } from './loop.ts';

/** Snapshot precision: three decimals of a world unit, so tests compare settled poses without float noise. */
const SNAPSHOT_SCALE = 1000;

/**
 * Rounds to snapshot precision.
 * @param v - Value.
 * @returns Rounded value.
 */
function round3(v: number): number {
  return Math.round(v * SNAPSHOT_SCALE) / SNAPSHOT_SCALE;
}

/** The content center the camera orbits by default. */
const HOME_TARGET = new Vector3(0, CONTENT_CENTER_Y, 0);

/** Camera state the tests read (exposed through the scene probe). */
export const cameraSnapshot = {
  position: [0, 0, 0] as number[],
  target: [0, 0, 0] as number[],
  distance: 0,
  moving: true,
};

/** A running tween between two camera placements. */
interface Tween {
  readonly from: Vector3;
  readonly to: Vector3;
  readonly fromTarget: Vector3;
  readonly toTarget: Vector3;
  readonly start: number;
}

/**
 * Smoothstep easing.
 * @param t - Progress 0–1.
 * @returns Eased progress.
 */
function ease(t: number): number {
  return smoothstep(t);
}

/**
 * Keyboard camera control, bound to the canvas region: arrows orbit, Shift+arrows pan, +/- zoom, 0 resets.
 * @param controls - The orbit controls.
 * @param event - Key event.
 * @returns True when the key was handled.
 */
export function handleCameraKey(controls: OrbitControlsImpl, event: KeyboardEvent): boolean {
  const cam = controls.object as PerspectiveCamera;
  const offset = cam.position.clone().sub(controls.target);
  const sph = new Spherical().setFromVector3(offset);
  const pan = (dx: number, dy: number) => {
    const right = new Vector3().setFromMatrixColumn(cam.matrix, 0).multiplyScalar(dx);
    const up = new Vector3().setFromMatrixColumn(cam.matrix, 1).multiplyScalar(dy);
    controls.target.add(right).add(up);
    cam.position.add(right).add(up);
  };
  switch (event.key) {
    case 'ArrowLeft':
      if (event.shiftKey) pan(-KEY_PAN_STEP, 0);
      else sph.theta -= KEY_ORBIT_STEP;
      break;
    case 'ArrowRight':
      if (event.shiftKey) pan(KEY_PAN_STEP, 0);
      else sph.theta += KEY_ORBIT_STEP;
      break;
    case 'ArrowUp':
      if (event.shiftKey) pan(0, KEY_PAN_STEP);
      else sph.phi = Math.max(MIN_POLAR, sph.phi - KEY_ORBIT_STEP);
      break;
    case 'ArrowDown':
      if (event.shiftKey) pan(0, -KEY_PAN_STEP);
      else sph.phi = Math.min(MAX_POLAR, sph.phi + KEY_ORBIT_STEP);
      break;
    case '+':
    case '=':
      sph.radius = Math.max(MIN_DISTANCE, sph.radius / KEY_ZOOM_FACTOR);
      break;
    case '-':
    case '_':
      sph.radius = Math.min(MAX_DISTANCE, sph.radius * KEY_ZOOM_FACTOR);
      break;
    default:
      return false;
  }
  if (!event.shiftKey || !event.key.startsWith('Arrow'))
    cam.position.copy(controls.target).add(new Vector3().setFromSpherical(sph));
  controls.update();
  return true;
}

/** Shared ref so the canvas region's key handler can reach the controls. */
export const controlsRef: { current: OrbitControlsImpl | null } = { current: null };

/**
 * Orbit controls plus pose tweens and resize refit.
 * @returns The controls element.
 */
export function CameraRig() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const request = useStore((s) => s.cameraRequest);
  const reducedMotion = useStore((s) => s.reducedMotion);
  const controls = useRef<OrbitControlsImpl | null>(null);
  const tween = useRef<Tween | null>(null);
  // The first framing is a cut: flying in from the canvas's default position would only delay the lesson.
  const framed = useRef(false);

  // Place the camera for a pose at the distance that fits the current viewport.
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const pose = request.pose === 'reset' ? POSES.front : POSES[request.pose];
    const distance = fitDistance(camera.fov, size.width / Math.max(1, size.height), undefined, undefined, size.height);
    const to = HOME_TARGET.clone().add(new Vector3(...poseOffset(pose, distance)));
    if (reducedMotion || !framed.current) {
      framed.current = true;
      camera.position.copy(to);
      c.target.copy(HOME_TARGET);
      c.update();
      tween.current = null;
    } else {
      tween.current = {
        from: camera.position.clone(),
        to,
        fromTarget: c.target.clone(),
        toTarget: HOME_TARGET.clone(),
        start: performance.now(),
      };
    }
    invalidate();
    // Refit on resize too: the size dependency re-runs this with the same pose.
  }, [request, size.width, size.height, camera, reducedMotion, invalidate]);

  useEffect(() => {
    controlsRef.current = controls.current;
    return () => {
      controlsRef.current = null;
    };
  }, []);

  useFrame(() => {
    const c = controls.current;
    if (!c) return;
    const t = tween.current;
    if (t) {
      const k = ease((performance.now() - t.start) / CAMERA_TWEEN_MS);
      camera.position.lerpVectors(t.from, t.to, k);
      c.target.lerpVectors(t.fromTarget, t.toTarget, k);
      c.update();
      if (k >= 1) tween.current = null;
      else invalidate();
    }
    cameraSnapshot.position = camera.position.toArray().map(round3);
    cameraSnapshot.target = c.target.toArray().map(round3);
    cameraSnapshot.distance = round3(camera.position.distanceTo(c.target));
    cameraSnapshot.moving = tween.current !== null;
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping={!reducedMotion}
      dampingFactor={0.12}
      minDistance={MIN_DISTANCE}
      maxDistance={MAX_DISTANCE}
      minPolarAngle={MIN_POLAR}
      maxPolarAngle={MAX_POLAR}
      target={HOME_TARGET.toArray()}
      onStart={() => {
        tween.current = null;
      }}
    />
  );
}
