// Scenarios for the exponent lattice: the corner vectors, the map onto the hexagon's plane (which must reproduce the
// video's layout), and the shortest corner form of any lattice point.
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { RING, opposite, neighbours } from '../../../src/domain/hexagon.ts';
import {
  add,
  CORNER_VECTOR,
  cornerForm,
  equals,
  nodeAt,
  ONE,
  ringNumber,
  scale,
  toPlane,
  type Vec,
} from '../../../src/domain/lattice.ts';

/** Plane positions are compared to this absolute tolerance (unit circumradius, double rounding only). */
const POSITION_TOLERANCE = 1e-12;

/** Expected corner angles in degrees, read off the source video: sin top-left, cos top-right, cot right, ... */
const VIDEO_ANGLE_DEG: Record<(typeof RING)[number], number> = {
  sin: 120,
  cos: 60,
  cot: 0,
  cosec: 300,
  sec: 240,
  tan: 180,
};

describe('GIVEN the lattice map onto the hexagon plane', () => {
  for (const corner of RING) {
    it(`WHEN ${corner} is mapped THEN it lands on the unit circle at ${VIDEO_ANGLE_DEG[corner]}° (|err| < ${POSITION_TOLERANCE})`, () => {
      const p = toPlane(CORNER_VECTOR[corner]);
      const rad = (VIDEO_ANGLE_DEG[corner] * Math.PI) / 180;
      expect(Math.abs(p.x - Math.cos(rad))).toBeLessThan(POSITION_TOLERANCE);
      expect(Math.abs(p.y - Math.sin(rad))).toBeLessThan(POSITION_TOLERANCE);
    });
  }

  it('WHEN the center (0,0) is mapped THEN it is the origin', () => {
    expect(toPlane(ONE)).toEqual({ x: 0, y: 0 });
  });
});

describe('GIVEN the corner vectors', () => {
  it('WHEN opposite corners are added THEN the sum is (0,0), the constant 1', () => {
    for (const c of RING) expect(add(CORNER_VECTOR[c], CORNER_VECTOR[opposite(c)])).toEqual(ONE);
  });

  it("WHEN a corner's two neighbours are added THEN the sum is that corner (the product rule)", () => {
    for (const c of RING) {
      const [l, r] = neighbours(c);
      expect(add(CORNER_VECTOR[l], CORNER_VECTOR[r])).toEqual(CORNER_VECTOR[c]);
    }
  });

  it('WHEN nodeAt is asked for each corner vector and (0,0) THEN it names them, and null off the hexagon', () => {
    for (const c of RING) expect(nodeAt(CORNER_VECTOR[c])).toBe(c);
    expect(nodeAt(ONE)).toBe('one');
    expect(nodeAt({ a: 2, b: 0 })).toBeNull();
    expect(nodeAt({ a: 1, b: 1 })).toBeNull();
  });
});

describe('GIVEN the shortest corner form', () => {
  it('WHEN given known points THEN it writes sin², tan·sec, sin·cos and 1', () => {
    expect(cornerForm({ a: 2, b: 0 })).toEqual([{ corner: 'sin', power: 2 }]);
    expect(cornerForm({ a: 1, b: -2 })).toEqual([
      { corner: 'sec', power: 1 },
      { corner: 'tan', power: 1 },
    ]);
    expect(cornerForm({ a: 1, b: 1 })).toEqual([
      { corner: 'sin', power: 1 },
      { corner: 'cos', power: 1 },
    ]);
    expect(cornerForm(ONE)).toEqual([]);
  });

  it('WHEN any lattice point is decomposed THEN the factors multiply back to it, using at most two adjacent corners', () => {
    fc.assert(
      fc.property(fc.integer({ min: -12, max: 12 }), fc.integer({ min: -12, max: 12 }), (a, b) => {
        const v: Vec = { a, b };
        const factors = cornerForm(v);
        expect(factors.length).toBeLessThanOrEqual(2);
        const rebuilt = factors.reduce((acc, f) => add(acc, scale(CORNER_VECTOR[f.corner], f.power)), ONE);
        expect(equals(rebuilt, v)).toBe(true);
        if (factors.length === 2) {
          const [f, g] = factors;
          const i = RING.indexOf(f!.corner);
          const j = RING.indexOf(g!.corner);
          expect(Math.min(Math.abs(i - j), RING.length - Math.abs(i - j))).toBe(1);
        }
      }),
      { seed: 20261230, numRuns: 500 },
    );
  });

  it('WHEN measuring ring numbers THEN the center is 0, corners 1, and sin² is 2', () => {
    expect(ringNumber(ONE)).toBe(0);
    for (const c of RING) expect(ringNumber(CORNER_VECTOR[c])).toBe(1);
    expect(ringNumber({ a: 2, b: 0 })).toBe(2);
  });
});
