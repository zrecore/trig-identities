// Camera framing math (pure, unit-tested): how far the camera must be to fit the content at any aspect ratio, and
// the authored poses as spherical directions.

import { CONTENT_HALF_HEIGHT, CONTENT_HALF_WIDTH, FIT_MARGIN, FIT_MARGIN_WIDTH } from '../config/scene.ts';
import { HUD_RESERVED_PX } from '../config/hud.ts';

/** Least share of the height the content may be given, however short the canvas. */
const MIN_USABLE_SHARE = 0.5;
import type { CameraPose } from '../story/chapters.ts';

/** Degrees in a half turn. */
const HALF_TURN_DEG = 180;

/**
 * Degrees to radians.
 * @param deg - Degrees.
 * @returns Radians.
 */
function toRadians(deg: number): number {
  return (deg * Math.PI) / HALF_TURN_DEG;
}

/**
 * Distance at which content of the given half-extents fills at most FIT_MARGIN of the view's height and
 * FIT_MARGIN_WIDTH of its width.
 * @param fovDeg - Vertical field of view in degrees.
 * @param aspect - Viewport width / height.
 * @param halfHeight - Content half height (world units).
 * @param halfWidth - Content half width (world units).
 * @param heightPx - Canvas height in CSS px (0 = ignore the HUD rows).
 * @returns Camera distance from the content center.
 */
export function fitDistance(
  fovDeg: number,
  aspect: number,
  halfHeight = CONTENT_HALF_HEIGHT,
  halfWidth = CONTENT_HALF_WIDTH,
  heightPx = 0,
): number {
  const t = Math.tan(toRadians(fovDeg / 2));
  // On short canvases the HUD rows take a larger share of the height, so the content must fit in what is left.
  const usable = heightPx > 0 ? Math.min(FIT_MARGIN, (heightPx - HUD_RESERVED_PX) / heightPx) : FIT_MARGIN;
  const byHeight = halfHeight / t / Math.max(MIN_USABLE_SHARE, usable);
  const byWidth = halfWidth / (t * aspect) / FIT_MARGIN_WIDTH;
  return Math.max(byHeight, byWidth);
}

/** A pose as angles: azimuth around the vertical axis and elevation above the hexagon's plane (radians). */
export interface PoseAngles {
  readonly azimuth: number;
  readonly elevation: number;
}

/** Authored poses: straight on, a gentle three-quarter tilt that shows depth, a low angle, and top-down. */
export const POSES: Readonly<Record<CameraPose, PoseAngles>> = {
  front: { azimuth: 0, elevation: 0 },
  tilt: { azimuth: -0.42, elevation: 0.3 },
  low: { azimuth: 0.35, elevation: -0.35 },
  top: { azimuth: 0, elevation: 1.1 },
};

/**
 * Camera offset from the target for a pose at a distance. The hexagon lies in the x–y plane facing +z, so
 * "elevation" tilts the camera up over the top edge and "azimuth" swings it sideways.
 * @param pose - Angles.
 * @param distance - Distance from target.
 * @returns [x, y, z] offset.
 */
export function poseOffset(pose: PoseAngles, distance: number): readonly [number, number, number] {
  const ce = Math.cos(pose.elevation);
  return [
    distance * ce * Math.sin(pose.azimuth),
    distance * Math.sin(pose.elevation),
    distance * ce * Math.cos(pose.azimuth),
  ];
}

/**
 * World units per CSS pixel on a plane at `depth` in front of a perspective camera.
 * @param fovDeg - Vertical field of view in degrees.
 * @param depth - Distance of the plane from the camera.
 * @param viewportHeightPx - Canvas height in CSS pixels.
 * @returns World units per pixel.
 */
export function unitsPerPixel(fovDeg: number, depth: number, viewportHeightPx: number): number {
  return (2 * depth * Math.tan(toRadians(fovDeg / 2))) / Math.max(1, viewportHeightPx);
}
