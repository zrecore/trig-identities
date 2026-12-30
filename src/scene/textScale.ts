// Keeps scene text legible on every screen: at the authored framing, the smallest text role must be at least
// MIN_TEXT_PX on screen, so on small canvases all scene text grows by a common factor (capped so layouts still fit).

import { useThree } from '@react-three/fiber';
import type { PerspectiveCamera } from 'three/webgpu';
import { MAX_TEXT_SCALE, MIN_TEXT_PX, WORLD_FONT_SIZE } from '../config/typography.ts';
import { fitDistance, unitsPerPixel } from './cameraFit.ts';

/** The smallest world font size of any scene text role. */
const SMALLEST = Math.min(...Object.values(WORLD_FONT_SIZE));

/**
 * The factor scene text is scaled by for a canvas, so the smallest role reaches MIN_TEXT_PX at the fitted framing.
 * @param fovDeg - Camera field of view (degrees).
 * @param widthPx - Canvas width (CSS px).
 * @param heightPx - Canvas height (CSS px).
 * @returns Scale factor in [1, MAX_TEXT_SCALE].
 */
export function textScale(fovDeg: number, widthPx: number, heightPx: number): number {
  const distance = fitDistance(fovDeg, widthPx / Math.max(1, heightPx), undefined, undefined, heightPx);
  const pxPerUnit = 1 / unitsPerPixel(fovDeg, distance, heightPx);
  return Math.min(MAX_TEXT_SCALE, Math.max(1, MIN_TEXT_PX / (SMALLEST * pxPerUnit)));
}

/**
 * The current canvas's text scale.
 * @returns Scale factor.
 */
export function useTextScale(): number {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  return textScale(camera.fov, size.width, size.height);
}
