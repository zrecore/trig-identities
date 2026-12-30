// Scenarios for build-and-check: true claims are accepted, false claims come with a counterexample angle where
// both sides are defined and differ, and the Pythagorean family is recognised numerically.
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { verifyChains, verifyEquation } from '../../../src/domain/verify.ts';
import { RING, type NodeId } from '../../../src/domain/hexagon.ts';
import { eq, fn, mul, num, sum } from '../../../src/domain/mathAst.ts';
import { chainVector, type Chain } from '../../../src/domain/combine.ts';
import { equals } from '../../../src/domain/lattice.ts';
import { evalVec } from '../../../src/domain/evaluate.ts';
import { COUNTEREXAMPLE_RELATIVE_GAP } from '../../../src/config/numeric.ts';

const one = (first: NodeId, ...rest: ['mul' | 'div', NodeId][]): Chain => ({
  first,
  steps: rest.map(([op, node]) => ({ op, node })),
});

describe('GIVEN chain claims', () => {
  it('WHEN sin × sec = tan is checked THEN it is true by the lattice', () => {
    expect(verifyChains(one('sin', ['mul', 'sec']), one('tan'))).toEqual({ verdict: 'true', basis: 'lattice' });
  });

  it('WHEN sin × cos = tan is checked THEN it is false with a counterexample where both sides differ', () => {
    const v = verifyChains(one('sin', ['mul', 'cos']), one('tan'));
    expect(v.verdict).toBe('false');
    if (v.verdict === 'false') {
      const gap = Math.abs(v.lhsValue - v.rhsValue) / Math.max(1, Math.abs(v.lhsValue), Math.abs(v.rhsValue));
      expect(gap).toBeGreaterThan(COUNTEREXAMPLE_RELATIVE_GAP);
    }
  });

  it('WHEN random claims are checked THEN the verdict is true exactly when the vectors match, never a false "true"', () => {
    const node = fc.constantFrom<NodeId>(...RING, 'one');
    const chain = fc.record({
      first: node,
      steps: fc.array(fc.record({ op: fc.constantFrom<'mul' | 'div'>('mul', 'div'), node }), { maxLength: 3 }),
    });
    fc.assert(
      fc.property(chain, chain, (l, r) => {
        const v = verifyChains(l, r);
        expect(v.verdict === 'true').toBe(equals(chainVector(l), chainVector(r)));
        if (v.verdict === 'false') {
          expect(evalVec(chainVector(l), v.theta)).toBeCloseTo(v.lhsValue, 12);
          expect(evalVec(chainVector(r), v.theta)).toBeCloseTo(v.rhsValue, 12);
        }
      }),
      { seed: 99, numRuns: 400 },
    );
  });
});

describe('GIVEN equations with sums', () => {
  it('WHEN each Pythagorean identity and the exam rearrangement are checked THEN they are true', () => {
    expect(verifyEquation(eq(sum([fn('sin', 2), fn('cos', 2)]), num(1))).verdict).toBe('true');
    expect(verifyEquation(eq(sum([fn('tan', 2), num(1)]), fn('sec', 2))).verdict).toBe('true');
    expect(verifyEquation(eq(sum([num(1), fn('cot', 2)]), fn('cosec', 2))).verdict).toBe('true');
    expect(verifyEquation(eq(fn('tan', 2), sum([fn('sec', 2), [-1, num(1)]]))).verdict).toBe('true');
  });

  it('WHEN a wrong Pythagorean claim is checked THEN it is false (sin² + cos² = 2)', () => {
    expect(verifyEquation(eq(sum([fn('sin', 2), fn('cos', 2)]), num(2))).verdict).toBe('false');
  });

  it('WHEN a product claim is checked numerically THEN it agrees with the lattice', () => {
    expect(verifyEquation(eq(mul([fn('sin'), fn('sec')]), fn('tan'))).verdict).toBe('true');
  });
});
