// Scenarios for the triangle picture: side lengths equal the functions they stand for, each triangle has a right
// angle and satisfies Pythagoras, and the focus picks the right triangles and sides for an identity.
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import {
  describeFocus,
  drawingAngle,
  DRAW_MAX,
  DRAW_MIN,
  rightTriangles,
  triangleFocus,
  type Pt,
} from '../../../src/domain/rightTriangle.ts';
import { evalNode } from '../../../src/domain/evaluate.ts';

/** Absolute tolerance for lengths and dot products in a unit-circle picture (double rounding only). */
const TOL = 1e-9;

const len = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);

describe('GIVEN the triangle picture at an angle in the first quadrant', () => {
  it('WHEN measured THEN every side is as long as its function, each has a right angle, and Pythagoras holds', () => {
    fc.assert(
      fc.property(fc.double({ min: 0.05, max: Math.PI / 2 - 0.05, noNaN: true }), (theta) => {
        for (const t of rightTriangles(theta)) {
          for (const s of t.sides) expect(Math.abs(len(s.from, s.to) - evalNode(s.fn, theta)!)).toBeLessThan(TOL);
          const [a, b, c] = t.vertices;
          const others = [a, b, c].filter((v) => v !== t.right) as [Pt, Pt];
          const u = [others[0][0] - t.right[0], others[0][1] - t.right[1]];
          const w = [others[1][0] - t.right[0], others[1][1] - t.right[1]];
          expect(Math.abs(u[0]! * w[0]! + u[1]! * w[1]!)).toBeLessThan(TOL);
          const [l1, l2, h] = t.sides.map((s) => len(s.from, s.to));
          expect(Math.abs(l1! ** 2 + l2! ** 2 - h! ** 2)).toBeLessThan(1e-7 * Math.max(1, h! ** 2));
        }
      }),
      { seed: 90, numRuns: 200 },
    );
  });

  it('WHEN asked outside the first quadrant THEN it refuses', () => {
    expect(() => rightTriangles(0)).toThrow();
    expect(() => rightTriangles(Math.PI / 2)).toThrow();
  });

  it('WHEN drawing any real angle THEN the drawing angle is its reference angle clamped to the safe range', () => {
    expect(drawingAngle((40 * Math.PI) / 180)).toBeCloseTo((40 * Math.PI) / 180, 12);
    expect(drawingAngle((140 * Math.PI) / 180)).toBeCloseTo((40 * Math.PI) / 180, 12);
    expect(drawingAngle(0.01)).toBe(DRAW_MIN);
    expect(drawingAngle(Math.PI / 2)).toBe(DRAW_MAX);
  });
});

describe('GIVEN an identity on screen', () => {
  it('WHEN a Pythagorean triangle is shaded THEN the same right triangle is shaded with the right angle emphasized', () => {
    expect(triangleFocus([], ['tan-one'])).toEqual({
      triangles: ['tan-one'],
      fns: ['tan', 'one', 'sec'],
      corner: 'right',
    });
  });

  it('WHEN tan = sin / cos is shown THEN the sin–cos triangle is shaded and two triangles cover all three functions', () => {
    const f = triangleFocus(['tan', 'sin', 'cos'], []);
    expect(f.triangles[0]).toBe('sin-cos');
    expect(f.triangles).toContain('tan-one');
    expect(f.corner).toBe('angle');
  });

  it('WHEN cosec × sin = 1 is shown THEN the triangles carrying sin and cosec are shaded', () => {
    const f = triangleFocus(['sin', 'cosec', 'one'], []);
    expect(new Set(f.triangles)).toEqual(new Set(['sin-cos', 'one-cot']));
  });

  it('WHEN nothing is emphasized THEN nothing is shaded and the description is empty', () => {
    const f = triangleFocus([], []);
    expect(f).toEqual({ triangles: [], fns: [], corner: 'none' });
    expect(describeFocus(f)).toBe('');
  });

  it('WHEN the sin–cos triangle is described THEN its sides are named by role', () => {
    expect(describeFocus(triangleFocus([], ['sin-cos']))).toBe(
      'In the sin–cos–1 triangle: sin the opposite side, cos the adjacent side, 1 the hypotenuse. The right angle makes it Pythagoras.',
    );
  });
});
