// Scenarios for the playground engine, exhaustively over every corner pair and both operations: the result vector,
// its value, and the rule label (derived from the vector and ring distance).
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import {
  chainExpr,
  chainVector,
  combine,
  vectorExpr,
  waysToMake,
  type Chain,
  type Op,
} from '../../../src/domain/combine.ts';
import { evalExpr, evalNode, evalVec } from '../../../src/domain/evaluate.ts';
import { RING, ringDistance, type NodeId } from '../../../src/domain/hexagon.ts';
import { toText } from '../../../src/domain/mathAst.ts';

/** Relative agreement between a combination's value and its named result. */
const TOLERANCE = 1e-9;
/** Angles at which values are compared; generic, away from every pole. */
const ANGLES = [0.37, 1.13, 2.29, 4.01, 5.77];
const OPS: readonly Op[] = ['mul', 'div'];
const NODES: readonly NodeId[] = [...RING, 'one'];

/**
 * Relative gap between two defined values.
 * @param x - First.
 * @param y - Second.
 * @returns |x − y| / max(1, |x|, |y|).
 */
function gap(x: number, y: number): number {
  return Math.abs(x - y) / Math.max(1, Math.abs(x), Math.abs(y));
}

describe('GIVEN every pair of hexagon nodes and both operations', () => {
  for (const a of NODES) {
    for (const op of OPS) {
      for (const b of NODES) {
        it(`WHEN ${a} ${op === 'mul' ? '×' : '÷'} ${b} THEN the result's value matches the operation (rel. err < ${TOLERANCE})`, () => {
          const c = combine(a, op, b);
          for (const t of ANGLES) {
            const x = evalNode(a, t)!;
            const y = evalNode(b, t)!;
            const expected = op === 'mul' ? x * y : x / y;
            expect(gap(evalVec(c.result, t)!, expected)).toBeLessThan(TOLERANCE);
            expect(gap(evalExpr(vectorExpr(c.result), t)!, expected)).toBeLessThan(TOLERANCE);
          }
        });
      }
    }
  }
});

describe('GIVEN the rule labels', () => {
  it('WHEN opposite corners are multiplied THEN the rule is reciprocal and the result is 1', () => {
    for (const a of RING)
      for (const b of RING) {
        if (ringDistance(a, b) !== 3) continue;
        const c = combine(a, 'mul', b);
        expect([c.node, c.rule]).toEqual(['one', 'reciprocal']);
      }
  });

  it('WHEN corners two apart are multiplied THEN the rule is product and the result is the corner between them', () => {
    expect(combine('tan', 'mul', 'cos')).toMatchObject({ node: 'sin', rule: 'product' });
    for (const a of RING)
      for (const b of RING) {
        if (ringDistance(a, b) !== 2) continue;
        const c = combine(a, 'mul', b);
        expect(c.rule).toBe('product');
        expect(c.node).not.toBeNull();
        expect(ringDistance(a, c.node as (typeof RING)[number])).toBe(1);
        expect(ringDistance(b, c.node as (typeof RING)[number])).toBe(1);
      }
  });

  it('WHEN adjacent corners are multiplied THEN the result is off the hexagon (sin × cos = sin·cos)', () => {
    expect(combine('sin', 'mul', 'cos')).toMatchObject({ node: null, rule: 'off-hexagon', result: { a: 1, b: 1 } });
    for (const a of RING)
      for (const b of RING) {
        if (ringDistance(a, b) === 1) expect(combine(a, 'mul', b).rule).toBe('off-hexagon');
      }
  });

  it('WHEN adjacent corners are divided THEN the rule is quotient (sin ÷ cos = tan)', () => {
    expect(combine('sin', 'div', 'cos')).toMatchObject({ node: 'tan', rule: 'quotient' });
    for (const a of RING)
      for (const b of RING) {
        if (ringDistance(a, b) === 1) expect(combine(a, 'div', b).rule).toBe('quotient');
      }
  });

  it('WHEN 1 is divided by a corner THEN the rule is reciprocal and the result is its opposite', () => {
    expect(combine('one', 'div', 'sin')).toMatchObject({ node: 'cosec', rule: 'reciprocal' });
  });

  it('WHEN a corner is divided by itself or combined with 1 THEN the rule is identity', () => {
    expect(combine('sin', 'div', 'sin').rule).toBe('identity');
    expect(combine('sin', 'mul', 'one').rule).toBe('identity');
  });

  it('WHEN corners two or three apart are divided THEN the result is off the hexagon', () => {
    for (const a of RING)
      for (const b of RING) {
        const d = ringDistance(a, b);
        if (d >= 2) expect(combine(a, 'div', b).rule).toBe('off-hexagon');
      }
  });
});

describe('GIVEN chains of combinations', () => {
  const nodeArb = fc.constantFrom(...NODES);
  const stepArb = fc.record({ op: fc.constantFrom(...OPS), node: nodeArb });

  it('WHEN a random chain is evaluated THEN its simplified form equals the chain as typed', () => {
    fc.assert(
      fc.property(nodeArb, fc.array(stepArb, { maxLength: 5 }), (first, steps) => {
        const chain: Chain = { first, steps };
        const typed = chainExpr(chain);
        const simplified = vectorExpr(chainVector(chain));
        for (const t of ANGLES) {
          const x = evalExpr(typed, t);
          const y = evalExpr(simplified, t);
          if (x === undefined || y === undefined) continue;
          expect(gap(x, y), `${toText(typed)} vs ${toText(simplified)}`).toBeLessThan(TOLERANCE);
        }
      }),
      { seed: 6, numRuns: 300 },
    );
  });

  it('WHEN the quick-test chain sin × sec is simplified THEN it reads tan θ', () => {
    expect(toText(vectorExpr(chainVector({ first: 'sin', steps: [{ op: 'mul', node: 'sec' }] })))).toBe('tan θ');
  });
});

describe('GIVEN the "which two make X?" search', () => {
  it('WHEN asked for tan THEN sin ÷ cos and sec ÷ cosec are among the answers, and every answer lands on tan', () => {
    const ways = waysToMake('tan', RING);
    const texts = ways.map((w) => `${w.left} ${w.op} ${w.right}`);
    expect(texts).toContain('sin div cos');
    expect(texts).toContain('sec div cosec');
    for (const w of ways) expect(w.node).toBe('tan');
  });
});
