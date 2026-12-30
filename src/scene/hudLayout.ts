// Lays out a row of HUD buttons in CSS pixels (pure, unit-tested): padding and gaps shrink first, then the label
// font, which never goes below the legibility floor; controls keep their full touch-target height throughout.

import { CONTROL_FONT_PX, CONTROL_GAP_PX, CONTROL_PAD_PX } from '../config/hud.ts';
import { MIN_TEXT_PX } from '../config/typography.ts';
import { textRun } from '../text/layout.ts';

/** Smallest padding and gap a crowded row may use (px). */
const MIN_PAD_PX = 4;
const MIN_GAP_PX = 4;

/** A laid-out row. */
export interface RowLayout {
  /** Label font size (px), at least MIN_TEXT_PX. */
  readonly font: number;
  /** Width of each control (px). */
  readonly widths: readonly number[];
  /** Center of each control relative to the row's start (px). */
  readonly centers: readonly number[];
  /** Total row width (px). */
  readonly total: number;
}

/**
 * Lays out labels in a row no wider than `available` px when possible.
 * @param labels - Button labels.
 * @param available - Width the row may use (px).
 * @returns The layout (it may exceed `available` only if even the floor font cannot fit).
 */
export function layoutRow(labels: readonly string[], available: number): RowLayout {
  const text = labels.map((l) => textRun(l, 'ui').width);
  const textSum = text.reduce((a, b) => a + b, 0);
  const gaps = Math.max(0, labels.length - 1);
  const width = (font: number, pad: number, gap: number) => textSum * font + 2 * pad * labels.length + gap * gaps;
  let font = CONTROL_FONT_PX;
  let pad = CONTROL_PAD_PX;
  let gap = CONTROL_GAP_PX;
  if (width(font, pad, gap) > available) {
    // Shrink padding and gaps together toward their minimums.
    const spare = available - textSum * font;
    const k =
      (spare - (2 * MIN_PAD_PX * labels.length + MIN_GAP_PX * gaps)) /
      (2 * (CONTROL_PAD_PX - MIN_PAD_PX) * labels.length + (CONTROL_GAP_PX - MIN_GAP_PX) * gaps);
    const t = Math.max(0, Math.min(1, k));
    pad = MIN_PAD_PX + (CONTROL_PAD_PX - MIN_PAD_PX) * t;
    gap = MIN_GAP_PX + (CONTROL_GAP_PX - MIN_GAP_PX) * t;
  }
  if (width(font, pad, gap) > available) {
    font = Math.max(MIN_TEXT_PX, (available - 2 * pad * labels.length - gap * gaps) / textSum);
  }
  const widths = text.map((w) => w * font + 2 * pad);
  const centers = widths.map((w, i) => widths.slice(0, i).reduce((s, x) => s + x + gap, 0) + w / 2);
  return { font, widths, centers, total: width(font, pad, gap) };
}
