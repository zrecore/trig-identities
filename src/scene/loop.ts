// The lesson loop clock. Each step's graphics replay on a fixed period: they animate for the active share of the
// period and then hold still. Only the active part requests frames (the canvas renders on demand), so a looping
// lesson costs no GPU time while it holds, while it is paused, or while the canvas is off screen.

import { useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { LOOP_ACTIVE_SHARE, LOOP_MS } from '../config/scene.ts';
import { useStore } from '../story/store.ts';

/** Smoothstep's cubic coefficient (3x² − 2x³). */
const SMOOTHSTEP_A = 3;
/** Smallest animation window, guarding a zero-length window against division by zero. */
const MIN_WINDOW = 1e-6;

/** When the current loop started (ms, performance.now()); reset whenever the content changes. */
const clock = { start: 0, running: false };

/**
 * Progress through the active part of the current loop: 0 → 1 while animating, then 1 during the hold. Returns 1
 * (the finished pose) when looping is off, so paused or reduced-motion views show the complete picture.
 * @returns Progress 0–1.
 */
export function loopProgress(): number {
  if (!clock.running) return 1;
  const t = ((performance.now() - clock.start) % LOOP_MS) / LOOP_MS;
  return Math.min(1, t / LOOP_ACTIVE_SHARE);
}

/**
 * Restarts the loop from the beginning (call when the step or the playground chain changes).
 */
export function restartLoop(): void {
  clock.start = performance.now();
}

/**
 * Smoothstep easing for loop progress.
 * @param t - Progress 0–1.
 * @returns Eased progress.
 */
export function ease(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (SMOOTHSTEP_A - 2 * x);
}

/**
 * Progress of an item that animates during a window of the loop (for sequenced drawing).
 * @param k - Loop progress 0–1.
 * @param from - Window start (0–1).
 * @param to - Window end (0–1).
 * @returns 0 before the window, 1 after it, linear inside.
 */
export function windowed(k: number, from: number, to: number): number {
  return Math.min(1, Math.max(0, (k - from) / Math.max(MIN_WINDOW, to - from)));
}

/**
 * Drives the loop: requests a frame each frame of the active part only, sleeps through the hold with one timer,
 * and stops while paused or while the canvas is out of view.
 * @param props - A key that changes whenever the animated content changes (restarts the loop), and whether the
 *   current content has anything that animates.
 * @returns Nothing visible.
 */
export function LoopDriver({ contentKey, animated }: { contentKey: string; animated: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  const canvas = useThree((s) => s.gl.domElement);
  // Frames are requested only when looping is on AND something on screen actually animates.
  const animating = useStore((s) => s.animating) && animated;

  useEffect(() => {
    let visible = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (visible && clock.running) invalidate();
    });
    observer.observe(canvas);
    clock.running = animating;
    restartLoop();
    invalidate();
    // Wake for each new period while holding (one timer, not a frame per hold tick).
    const tick = () => {
      if (!clock.running) return;
      const intoLoop = (performance.now() - clock.start) % LOOP_MS;
      timer = setTimeout(() => {
        if (visible) invalidate();
        tick();
      }, LOOP_MS - intoLoop);
    };
    tick();
    driverState.visible = () => visible;
    return () => {
      observer.disconnect();
      clearTimeout(timer);
      clock.running = false;
    };
  }, [contentKey, animating, canvas, invalidate]);

  useFrame(() => {
    if (!clock.running || !driverState.visible()) return;
    const t = ((performance.now() - clock.start) % LOOP_MS) / LOOP_MS;
    if (t < LOOP_ACTIVE_SHARE) invalidate();
  });
  return null;
}

/** Visibility getter shared between the effect and the frame callback. */
const driverState = { visible: () => true };
