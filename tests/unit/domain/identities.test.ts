// Scenarios for the identity generator: exactly 27 identities in the 6/12/6/3 split, no duplicates, and every one
// true numerically at many angles away from its poles.
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { allIdentities, reciprocalProductForm } from '../../../src/domain/identities.ts';
import { equationText } from '../../../src/domain/mathAst.ts';
import { evalExpr } from '../../../src/domain/evaluate.ts';
import { RING } from '../../../src/domain/hexagon.ts';

/** Relative agreement required between the two sides of a true identity (double arithmetic). */
const TOLERANCE = 1e-9;

describe('GIVEN the hexagon', () => {
  const ids = allIdentities();

  it('WHEN all identities are generated THEN there are exactly 27, split 6 / 12 / 6 / 3', () => {
    expect(ids).toHaveLength(27);
    const count = (k: string) => ids.filter((i) => i.kind === k).length;
    expect([count('reciprocal'), count('quotient'), count('product'), count('pythagorean')]).toEqual([6, 12, 6, 3]);
  });

  it('WHEN their texts are compared THEN no two identities are the same', () => {
    const texts = ids.map((i) => equationText(i.equation));
    expect(new Set(texts).size).toBe(texts.length);
  });

  it('WHEN known identities from the video are looked up THEN they are present', () => {
    const texts = new Set(ids.map((i) => equationText(i.equation)));
    for (const t of [
      'tan θ = sin θ / cos θ',
      'tan θ = sec θ / cosec θ',
      'sin θ = tan θ cos θ',
      'sin θ = 1 / cosec θ',
      'sin² θ + cos² θ = 1',
      'tan² θ + 1 = sec² θ',
      '1 + cot² θ = cosec² θ',
    ]) {
      expect(texts.has(t), t).toBe(true);
    }
  });

  it(`WHEN each identity is evaluated at random angles THEN both sides agree (relative error < ${TOLERANCE}) wherever defined`, () => {
    fc.assert(
      fc.property(fc.double({ min: -10, max: 10, noNaN: true }), (theta) => {
        for (const id of ids) {
          const l = evalExpr(id.equation.lhs, theta);
          const r = evalExpr(id.equation.rhs!, theta);
          if (l === undefined || r === undefined) continue;
          expect(
            Math.abs(l - r) / Math.max(1, Math.abs(l), Math.abs(r)),
            `${equationText(id.equation)} at ${theta}`,
          ).toBeLessThan(TOLERANCE);
        }
      }),
      { seed: 27, numRuns: 400 },
    );
  });

  it('WHEN the reciprocal product forms are evaluated THEN corner × opposite = 1', () => {
    for (const c of RING) {
      const q = reciprocalProductForm(c);
      const l = evalExpr(q.lhs, 0.7);
      expect(l).toBeDefined();
      expect(Math.abs(l! - 1)).toBeLessThan(TOLERANCE);
    }
  });
});
