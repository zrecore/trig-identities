// Scenarios for exact unit-circle values: at every multiple of 15°, every corner's exact value equals its decimal
// value, arithmetic in Q(√2, √3) is exact, and values print the way a textbook writes them.
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { RING } from '../../../src/domain/hexagon.ts';
import { CORNER_VECTOR } from '../../../src/domain/lattice.ts';
import { evalVec } from '../../../src/domain/evaluate.ts';
import {
  add,
  ex,
  exactExpr,
  exactNode,
  exactVec,
  inv,
  isZero,
  mulExact,
  q,
  specialDegrees,
  toNumber,
} from '../../../src/domain/exact.ts';
import { toText } from '../../../src/domain/mathAst.ts';

/** Relative agreement between an exact value and its double evaluation. */
const TOL = 1e-12;
const rad = (deg: number) => (deg * Math.PI) / 180;

describe('GIVEN the special angles', () => {
  for (let deg = 0; deg < 360; deg += 15) {
    it(`WHEN every corner is evaluated exactly at ${deg}° THEN it matches the decimal value, and poles are undefined`, () => {
      for (const c of RING) {
        const e = exactVec(CORNER_VECTOR[c], deg);
        const d = evalVec(CORNER_VECTOR[c], rad(deg));
        if (d === undefined) expect(e).toBeUndefined();
        else expect(Math.abs(toNumber(e!) - d) / Math.max(1, Math.abs(d))).toBeLessThan(TOL);
      }
    });
  }

  it('WHEN off-hexagon powers are evaluated THEN sin² 30° = 1/4 and tan·sec at 45° = √2', () => {
    expect(toText(exactExpr(exactVec({ a: 2, b: 0 }, 30)!))).toBe('1 / 4');
    expect(toText(exactExpr(exactVec({ a: 1, b: -2 }, 45)!))).toBe('√2');
  });

  it('WHEN values print THEN they read like a textbook', () => {
    const at = (c: (typeof RING)[number], deg: number) => toText(exactExpr(exactNode(c, rad(deg))!));
    expect(at('sin', 30)).toBe('1 / 2');
    expect(at('cos', 30)).toBe('√3 / 2');
    expect(at('tan', 30)).toBe('√3 / 3');
    expect(at('sec', 30)).toBe('2√3 / 3');
    expect(at('sin', 15)).toBe('(√6 − √2) / 4');
    expect(at('tan', 15)).toBe('2 − √3');
    expect(at('cos', 150)).toBe('−√3 / 2');
    expect(at('sin', 90)).toBe('1');
  });

  it('WHEN the angle is not a multiple of 15° THEN there is no exact value', () => {
    expect(specialDegrees(rad(40))).toBeNull();
    expect(exactNode('sin', rad(40))).toBeUndefined();
    expect(specialDegrees(rad(390))).toBe(30);
  });
});

describe('GIVEN arithmetic in Q(√2, √3)', () => {
  const rat = fc.integer({ min: -9, max: 9 }).chain((n) => fc.integer({ min: 1, max: 9 }).map((d) => q(n, d)));
  const exact = fc.tuple(rat, rat, rat, rat).map(([a, b, c, d]) => ex(a, b, c, d));

  it('WHEN random values are multiplied, added and inverted THEN the results match the doubles', () => {
    fc.assert(
      fc.property(exact, exact, (x, y) => {
        expect(toNumber(mulExact(x, y))).toBeCloseTo(toNumber(x) * toNumber(y), 9);
        expect(toNumber(add(x, y))).toBeCloseTo(toNumber(x) + toNumber(y), 9);
        if (!isZero(x)) expect(toNumber(mulExact(x, inv(x)))).toBeCloseTo(1, 9);
      }),
      { seed: 15, numRuns: 300 },
    );
  });
});
