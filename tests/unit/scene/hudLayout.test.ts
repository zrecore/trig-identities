// Scenarios for HUD rows: labels stay legible (≥ the floor) and rows fit the narrowest supported canvas.
import { describe, expect, it } from 'vitest';
import { layoutRow } from '../../../src/scene/hudLayout.ts';
import { EDGE_MARGIN_PX } from '../../../src/config/hud.ts';
import { MIN_TEXT_PX } from '../../../src/config/typography.ts';

/** The narrowest canvas the layout supports (320 px viewport minus page gutters). */
const NARROW_CANVAS = 288;
const ROWS = {
  chips: ['00', '01', '02', '03', '04', '05', '06', 'Play'],
  tools: ['Pause', 'Values', 'Reset view'],
  lesson: ['Back', '7 / 7', 'Next'],
  playground: ['×', '÷', '+', '−', 'Undo', 'Clear', 'Lesson'],
};

describe('GIVEN the HUD rows', () => {
  for (const [name, labels] of Object.entries(ROWS)) {
    it(`WHEN the ${name} row is laid out on a ${NARROW_CANVAS} px canvas THEN it fits and its labels are at least ${MIN_TEXT_PX} px`, () => {
      const row = layoutRow(labels, NARROW_CANVAS - 2 * EDGE_MARGIN_PX);
      expect(row.font).toBeGreaterThanOrEqual(MIN_TEXT_PX);
      expect(row.total).toBeLessThanOrEqual(NARROW_CANVAS - 2 * EDGE_MARGIN_PX + 1e-9);
    });
  }

  it('WHEN there is plenty of room THEN the row uses the full font and padding', () => {
    const row = layoutRow(ROWS.chips, 2000);
    expect(row.font).toBe(15);
  });
});
