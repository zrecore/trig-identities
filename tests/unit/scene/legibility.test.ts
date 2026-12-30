// Scenarios for legibility: at the authored framing, every scene text role renders at or above the minimum size on
// desktop, tablet and phone canvases (canvas sizes measured from the layout at those viewports).
import { describe, expect, it } from 'vitest';
import { textScale } from '../../../src/scene/textScale.ts';
import { fitDistance, unitsPerPixel } from '../../../src/scene/cameraFit.ts';
import { CAMERA_FOV } from '../../../src/config/scene.ts';
import { MIN_TEXT_PX, WORLD_FONT_SIZE } from '../../../src/config/typography.ts';

/** Canvas sizes (CSS px) the app lays out at common viewports (desktop 1280×800, tablet, phones). */
const CANVASES = {
  desktop: [872, 728],
  wide: [2152, 1368],
  tablet: [736, 635],
  phone: [358, 658],
  smallPhone: [288, 499],
} as const;

describe('GIVEN the scene text roles', () => {
  for (const [name, [w, h]] of Object.entries(CANVASES)) {
    it(`WHEN shown on a ${name} canvas (${w}×${h}) THEN every role is at least ${MIN_TEXT_PX} px`, () => {
      const s = textScale(CAMERA_FOV, w, h);
      const pxPerUnit = 1 / unitsPerPixel(CAMERA_FOV, fitDistance(CAMERA_FOV, w / h, undefined, undefined, h), h);
      for (const [role, size] of Object.entries(WORLD_FONT_SIZE)) {
        expect(size * s * pxPerUnit, role).toBeGreaterThanOrEqual(MIN_TEXT_PX - 1e-9);
      }
    });
  }
});
