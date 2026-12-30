// Scenarios for camera framing: the content fits the frustum at every aspect from tall phones to ultrawide.
import { describe, expect, it } from 'vitest';
import { fitDistance, poseOffset, POSES, unitsPerPixel } from '../../../src/scene/cameraFit.ts';
import {
  CAMERA_FOV,
  CONTENT_HALF_HEIGHT,
  CONTENT_HALF_WIDTH,
  FIT_MARGIN,
  FIT_MARGIN_WIDTH,
} from '../../../src/config/scene.ts';

describe('GIVEN the camera fit', () => {
  for (const aspect of [0.4, 0.46, 0.75, 1, 1.33, 1.78, 2.4, 3]) {
    it(`WHEN the aspect is ${aspect} THEN the content stays inside the margins (≤ ${FIT_MARGIN} of height, ≤ ${FIT_MARGIN_WIDTH} of width)`, () => {
      const d = fitDistance(CAMERA_FOV, aspect);
      const halfViewH = d * Math.tan(((CAMERA_FOV / 2) * Math.PI) / 180);
      const halfViewW = halfViewH * aspect;
      expect(CONTENT_HALF_HEIGHT / halfViewH).toBeLessThanOrEqual(FIT_MARGIN + 1e-12);
      expect(CONTENT_HALF_WIDTH / halfViewW).toBeLessThanOrEqual(FIT_MARGIN_WIDTH + 1e-12);
    });
  }

  it('WHEN poses are placed THEN each is at the requested distance', () => {
    for (const pose of Object.values(POSES)) {
      const [x, y, z] = poseOffset(pose, 10);
      expect(Math.hypot(x, y, z)).toBeCloseTo(10, 9);
    }
  });

  it('WHEN converting pixels THEN a 44 px control is 44 × units-per-pixel tall', () => {
    const upp = unitsPerPixel(40, 1, 800);
    expect(upp * 800).toBeCloseTo(2 * Math.tan((20 * Math.PI) / 180), 12);
  });
});
