// Scenarios for configuration: the palette meets WCAG contrast on the background (dimmed labels included), and the
// shell/Compose policy file agrees with the values the app and tests use.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  BACKGROUND,
  DIM_OPACITY,
  GREEN,
  INK,
  MIN_LARGE_CONTRAST,
  MIN_TEXT_CONTRAST,
  ORANGE,
  PURPLE,
  RED,
  TEAL,
} from '../../../src/config/palette.ts';
import { CONTROL_HEIGHT_PX } from '../../../src/config/hud.ts';

/**
 * sRGB hex to linear-light relative luminance (WCAG 2.2 definition).
 * @param hex - "#rrggbb".
 * @returns Luminance 0–1.
 */
function luminance(hex: string): number {
  const c = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}

/**
 * Contrast ratio of two colors.
 * @param a - Hex color.
 * @param b - Hex color.
 * @returns Ratio ≥ 1.
 */
function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

/**
 * A color blended over the background at an opacity (how a dimmed label actually appears).
 * @param hex - Foreground.
 * @param alpha - Opacity 0–1.
 * @returns Blended hex.
 */
function over(hex: string, alpha: number): string {
  const ch = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16);
  return `#${[1, 3, 5]
    .map((i) =>
      Math.round(ch(hex, i) * alpha + ch(BACKGROUND, i) * (1 - alpha))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

describe('GIVEN the palette on the scene background', () => {
  for (const [name, color] of Object.entries({ INK, TEAL, ORANGE, PURPLE, RED, GREEN })) {
    it(`WHEN ${name} text is drawn THEN it meets ${MIN_TEXT_CONTRAST}:1`, () => {
      expect(contrast(color, BACKGROUND)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    });
  }

  for (const [name, color] of Object.entries({ INK, TEAL, ORANGE })) {
    it(`WHEN a dimmed ${name} label (opacity ${DIM_OPACITY}) is drawn THEN it still meets ${MIN_LARGE_CONTRAST}:1`, () => {
      expect(contrast(over(color, DIM_OPACITY), BACKGROUND)).toBeGreaterThanOrEqual(MIN_LARGE_CONTRAST);
    });
  }
});

describe('GIVEN the shared policy file', () => {
  const policy = Object.fromEntries(
    readFileSync('config/policy.env', 'utf8')
      .split('\n')
      .filter((l) => /^[A-Z_]+=/.test(l))
      .map((l) => l.split('=') as [string, string]),
  );

  it('WHEN read THEN it defines every value Compose and the scripts need', () => {
    for (const key of [
      'DEV_PORT',
      'PREVIEW_PORT',
      'DEV_MEM_LIMIT',
      'PREVIEW_MEM_LIMIT',
      'BUILD_MEM_LIMIT',
      'CPU_SHARE_RATIO',
      'DISK_FLOOR_GIB',
      'MEMORY_FREE_FLOOR_PCT',
    ]) {
      expect(policy[key], key).toBeDefined();
    }
  });

  it('WHEN the share ratio is read THEN it is a fraction in (0, 1]', () => {
    const r = Number(policy['CPU_SHARE_RATIO']);
    expect(r).toBeGreaterThan(0);
    expect(r).toBeLessThanOrEqual(1);
  });

  it('WHEN the HUD control height is checked THEN it meets the 44 px target size', () => {
    expect(CONTROL_HEIGHT_PX).toBeGreaterThanOrEqual(44);
  });
});
