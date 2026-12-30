// Build-and-check: decides whether a learner's claimed identity is true. Products and quotients of hexagon nodes
// are decided exactly by comparing lattice vectors; anything with sums (the Pythagorean family) is decided by
// evaluating both sides at generic angles. A false claim always comes with a counterexample angle where both sides
// are defined and differ.

import { COUNTEREXAMPLE_RELATIVE_GAP, IDENTITY_RELATIVE_TOLERANCE, VERIFY_ANGLES } from '../config/numeric.ts';
import { chainPoly, isProduct, type Chain } from './combine.ts';
import { polyEquals, polyEval } from './poly.ts';
import { evalExpr } from './evaluate.ts';
import type { Equation } from './mathAst.ts';

/** Why a verdict was reached. */
export type Basis = 'lattice' | 'numeric';

/** The verifier's answer. */
export type Verdict =
  | { readonly verdict: 'true'; readonly basis: Basis }
  | {
      readonly verdict: 'false';
      readonly basis: Basis;
      /** An angle (radians) where both sides are defined and differ. */
      readonly theta: number;
      readonly lhsValue: number;
      readonly rhsValue: number;
    };

/**
 * Relative closeness of two values: |x − y| / max(1, |x|, |y|).
 * @param x - First value.
 * @param y - Second value.
 * @returns The relative gap.
 */
function relativeGap(x: number, y: number): number {
  return Math.abs(x - y) / Math.max(1, Math.abs(x), Math.abs(y));
}

/**
 * Finds an angle where two sides are defined and differ by more than the counterexample gap.
 * @param lhs - Left side as a function of θ.
 * @param rhs - Right side as a function of θ.
 * @returns The counterexample, or null if the sides agree at every sampled angle.
 */
function findCounterexample(
  lhs: (theta: number) => number | undefined,
  rhs: (theta: number) => number | undefined,
): { theta: number; lhsValue: number; rhsValue: number } | null {
  for (const theta of VERIFY_ANGLES) {
    const l = lhs(theta);
    const r = rhs(theta);
    if (l === undefined || r === undefined) continue;
    if (relativeGap(l, r) > COUNTEREXAMPLE_RELATIVE_GAP) return { theta, lhsValue: l, rhsValue: r };
  }
  return null;
}

/**
 * Verifies a claim between two chains: identical polynomials are true exactly (for products, identical lattice
 * points); otherwise a sampled angle where they differ makes it false, and none makes it true numerically.
 * @param lhs - Left chain.
 * @param rhs - Right chain.
 * @returns The verdict; a false verdict includes a counterexample.
 * @throws {Error} If the vectors differ but no sampled angle separates them (would indicate a broken sample set).
 */
export function verifyChains(lhs: Chain, rhs: Chain): Verdict {
  const lp = chainPoly(lhs);
  const rp = chainPoly(rhs);
  if (polyEquals(lp, rp)) return { verdict: 'true', basis: 'lattice' };
  const ce = findCounterexample(
    (t) => polyEval(lp, t),
    (t) => polyEval(rp, t),
  );
  // Different polynomials can still be the same function (1 − sin² = cos²): then no angle separates them.
  if (ce === null) {
    if (isProduct(lhs) && isProduct(rhs)) throw new Error('distinct lattice vectors agreed at every sample angle');
    return { verdict: 'true', basis: 'numeric' };
  }
  return { verdict: 'false', basis: isProduct(lhs) && isProduct(rhs) ? 'lattice' : 'numeric', ...ce };
}

/**
 * Numerically verifies any equation (needed once sums appear). True when both sides agree within tolerance at every
 * sampled angle where both are defined, and at least half the samples are usable.
 * @param q - The claimed equation.
 * @returns The verdict.
 * @throws {Error} If too few sample angles are defined to decide.
 */
export function verifyEquation(q: Equation): Verdict {
  const right = q.rhs;
  if (right === null) throw new Error('cannot verify an expression without a right-hand side');
  const lhs = (t: number) => evalExpr(q.lhs, t);
  const rhs = (t: number) => evalExpr(right, t);
  let usable = 0;
  for (const theta of VERIFY_ANGLES) {
    const l = lhs(theta);
    const r = rhs(theta);
    if (l === undefined || r === undefined) continue;
    usable++;
    if (relativeGap(l, r) > IDENTITY_RELATIVE_TOLERANCE) {
      const ce = findCounterexample(lhs, rhs);
      if (ce !== null) return { verdict: 'false', basis: 'numeric', ...ce };
    }
  }
  if (usable * 2 < VERIFY_ANGLES.length) throw new Error('too few defined sample angles to verify this equation');
  return { verdict: 'true', basis: 'numeric' };
}
