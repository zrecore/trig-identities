// Sums in the playground. With + and −, a chain is a sum of products (× and ÷ bind tighter), and each product is a
// lattice point sinᵃθ·cosᵇθ. The result is a polynomial over lattice points: like terms combine exactly, and a sum
// that collapses to a single term (1 − sin²θ = cos²θ) is found by checking candidate terms numerically, which is how
// the Pythagorean triangles show up in the playground.

import { VERIFY_ANGLES, IDENTITY_RELATIVE_TOLERANCE } from '../config/numeric.ts';
import { add as addExact, exactExpr, exactVec, mulExact, ex, q, type Exact } from './exact.ts';
import { evalVec } from './evaluate.ts';
import { equals, nodeAt, ringNumber, vectorOf, type Vec } from './lattice.ts';
import { frac, group, mul, num, sum, type Expr } from './mathAst.ts';
import { TRIANGLES, type NodeId, type PythagoreanTriangle } from './hexagon.ts';

/** A term: integer coefficient times a lattice point. */
export interface Term {
  readonly v: Vec;
  readonly k: number;
}

/** A polynomial: distinct lattice points with non-zero coefficients, in a canonical order. */
export type Poly = readonly Term[];

/** The steps a chain can take: products and quotients bind tighter than sums and differences. */
export type ChainOp = 'mul' | 'div' | 'add' | 'sub';

/**
 * Canonical form: like terms merged, zero coefficients dropped, sorted by ring then by exponents.
 * @param terms - Any terms.
 * @returns The polynomial.
 */
export function normalize(terms: readonly Term[]): Poly {
  const merged: Term[] = [];
  for (const t of terms) {
    const same = merged.findIndex((m) => equals(m.v, t.v));
    if (same >= 0) merged[same] = { v: t.v, k: merged[same]!.k + t.k };
    else merged.push(t);
  }
  return merged
    .filter((t) => t.k !== 0)
    .sort((x, y) => ringNumber(x.v) - ringNumber(y.v) || y.v.a - x.v.a || y.v.b - x.v.b);
}

/**
 * Whether two polynomials are identical term by term.
 * @param x - Polynomial.
 * @param y - Polynomial.
 * @returns True when equal.
 */
export function polyEquals(x: Poly, y: Poly): boolean {
  return x.length === y.length && x.every((t, i) => equals(t.v, y[i]!.v) && t.k === y[i]!.k);
}

/**
 * Value at an angle.
 * @param p - Polynomial.
 * @param theta - Angle in radians.
 * @returns The value, or undefined if any term is at a pole.
 */
export function polyEval(p: Poly, theta: number): number | undefined {
  let total = 0;
  for (const t of p) {
    const v = evalVec(t.v, theta);
    if (v === undefined) return undefined;
    total += t.k * v;
  }
  return total;
}

/**
 * Exact value at a special angle.
 * @param p - Polynomial.
 * @param deg - Degrees, a multiple of 15.
 * @returns The value, or undefined at a pole.
 */
export function polyExact(p: Poly, deg: number): Exact | undefined {
  let total = ex();
  for (const t of p) {
    const v = exactVec(t.v, deg);
    if (!v) return undefined;
    total = addExact(total, mulExact(ex(q(t.k)), v));
  }
  return total;
}

/**
 * A term as math: the coefficient (if not ±1) juxtaposed with the corner form; the sign is left to the caller.
 * @param v - Lattice point.
 * @param k - Positive coefficient.
 * @param cornerExpr - Writes a lattice point in corner form.
 * @returns The expression.
 */
function termBody(v: Vec, k: number, cornerExpr: (v: Vec) => Expr): Expr {
  const body = cornerExpr(v);
  if (k === 1) return body;
  if (body.kind === 'num' && body.value === 1) return num(k);
  return mul([num(k), body], false);
}

/**
 * A polynomial as math (2 sin θ − cos² θ + 1), using the caller's corner-form writer for each lattice point.
 * @param p - Polynomial.
 * @param cornerExpr - Writes a lattice point in corner form.
 * @returns The expression (0 for the empty polynomial).
 */
export function polyExpr(p: Poly, cornerExpr: (v: Vec) => Expr): Expr {
  if (p.length === 0) return num(0);
  const first = p[0]!;
  if (p.length === 1 && first.k > 0) return termBody(first.v, first.k, cornerExpr);
  // Positive terms first (sec θ − tan θ rather than −tan θ + sec θ), otherwise canonical order.
  const ordered = [...p].sort((x, y) => Number(y.k > 0) - Number(x.k > 0));
  return sum(ordered.map((t) => [t.k < 0 ? -1 : 1, termBody(t.v, Math.abs(t.k), cornerExpr)] as const));
}

/** A simplified polynomial and how it simplified. */
export interface Simplified {
  readonly expr: Expr;
  /** 'none' (already simplest), 'like-terms' (terms merged), or 'pythagorean' (collapsed to one term). */
  readonly how: 'none' | 'like-terms' | 'pythagorean';
  /** The single lattice point it equals with coefficient 1, if any (it may then land on the hexagon). */
  readonly vector: Vec | null;
  /** The single-term form, if it has one. */
  readonly single: Term | null;
}

/** Coefficients tried when looking for a single-term equivalent. */
const CANDIDATE_COEFFICIENTS = [1, -1, 2, -2, 3, -3];
/** Lattice rings searched for a single-term equivalent (sec² is ring 2; three rings leave room for chains). */
const CANDIDATE_RINGS = 3;

/** Candidate lattice points: every point within CANDIDATE_RINGS of the center. */
const CANDIDATE_POINTS: readonly Vec[] = (() => {
  const out: Vec[] = [];
  const r = CANDIDATE_RINGS;
  for (let a = -2 * r; a <= 2 * r; a++)
    for (let b = -2 * r; b <= 2 * r; b++) if (ringNumber({ a, b }) <= r) out.push({ a, b });
  return out.sort((x, y) => ringNumber(x) - ringNumber(y));
})();

/**
 * Whether a polynomial equals a single term at every sampled angle where both are defined (at least half usable).
 * @param p - Polynomial.
 * @param t - Candidate term.
 * @returns True when they agree.
 */
function agrees(p: Poly, t: Term): boolean {
  let usable = 0;
  for (const theta of VERIFY_ANGLES) {
    const x = polyEval(p, theta);
    const y = evalVec(t.v, theta);
    if (x === undefined || y === undefined) continue;
    usable++;
    const yy = t.k * y;
    if (Math.abs(x - yy) / Math.max(1, Math.abs(x), Math.abs(yy)) > IDENTITY_RELATIVE_TOLERANCE) return false;
  }
  return usable * 2 >= VERIFY_ANGLES.length;
}

/**
 * Simplifies a polynomial: a single term stays as it is; otherwise it looks for one term the sum equals (the
 * Pythagorean collapses), and else keeps the combined sum.
 * @param p - Polynomial (already normalized).
 * @param typedTerms - How many terms were typed (to tell whether like terms merged).
 * @param cornerExpr - Writes a lattice point in corner form.
 * @returns The simplest form found.
 */
export function simplify(p: Poly, typedTerms: number, cornerExpr: (v: Vec) => Expr): Simplified {
  const merged = p.length < typedTerms;
  if (p.length === 0) return { expr: num(0), how: merged ? 'like-terms' : 'none', vector: null, single: null };
  if (p.length === 1) {
    const t = p[0]!;
    return {
      expr: polyExpr(p, cornerExpr),
      how: merged ? 'like-terms' : 'none',
      vector: t.k === 1 ? t.v : null,
      single: t,
    };
  }
  for (const v of CANDIDATE_POINTS) {
    for (const k of CANDIDATE_COEFFICIENTS) {
      const t = { v, k };
      if (agrees(p, t))
        return { expr: polyExpr([t], cornerExpr), how: 'pythagorean', vector: k === 1 ? v : null, single: t };
    }
  }
  return { expr: polyExpr(p, cornerExpr), how: merged ? 'like-terms' : 'none', vector: null, single: null };
}

/**
 * Exact value of a polynomial as math, at a special angle.
 * @param p - Polynomial.
 * @param deg - Degrees.
 * @returns The expression, or null at a pole.
 */
export function polyExactExpr(p: Poly, deg: number): Expr | null {
  const v = polyExact(p, deg);
  return v ? exactExpr(v) : null;
}

/**
 * The lattice point of a node (re-exported for chain code).
 * @param n - Node.
 * @returns Its vector.
 */
export function nodeVec(n: NodeId): Vec {
  return vectorOf(n);
}

/**
 * The hexagon's Pythagorean triangle behind a set of squared terms: each term (an even lattice point, e.g. sin² =
 * (2, 0)) is the square of a node, and the triangle whose three nodes contain them all is the identity used.
 * @param squares - Lattice points of the squared terms involved (the constant 1 is the center squared).
 * @returns The triangle id, or null if they are not squares of one triangle's nodes.
 */
export function pythagoreanTriangle(squares: readonly Vec[]): PythagoreanTriangle['id'] | null {
  const roots: NodeId[] = [];
  for (const v of squares) {
    if (v.a % 2 !== 0 || v.b % 2 !== 0) return null;
    const n = nodeAt({ a: v.a / 2, b: v.b / 2 });
    if (n === null) return null;
    roots.push(n);
  }
  const t = TRIANGLES.find((tri) => roots.every((r) => [tri.top[0], tri.top[1], tri.bottom].includes(r)));
  return t?.id ?? null;
}

/** A conjugate equivalent of a two-term sum: S × (its conjugate) collapses to one term, so S = term ÷ conjugate. */
export interface ConjugateForm {
  /** (P + Q)(P − Q) = T: the product that proves it, a Pythagorean identity rearranged. */
  readonly product: { readonly lhs: Expr; readonly rhs: Expr };
  /** S = T / (P − Q). */
  readonly equivalent: Expr;
  /** The Pythagorean triangle whose identity collapses the difference of squares. */
  readonly triangle: PythagoreanTriangle['id'] | null;
}

/**
 * Finds the conjugate form of a sum of two terms with coefficients ±1, e.g. 1 + sin θ = cos² θ / (1 − sin θ) and
 * sec θ + tan θ = 1 / (sec θ − tan θ). With S = P + Q, S·(P − Q) = P² − Q²; when a Pythagorean identity collapses
 * that difference of squares to a single term T, S = T / (P − Q). The orientation is chosen so T is positive.
 * @param p - Polynomial (normalized).
 * @param cornerExpr - Writes a lattice point in corner form.
 * @returns The form, or null when the sum has another shape or the difference of squares does not collapse.
 */
export function conjugateForm(p: Poly, cornerExpr: (v: Vec) => Expr): ConjugateForm | null {
  if (p.length !== 2 || p.some((t) => Math.abs(t.k) !== 1)) return null;
  const [x, y] = p as readonly [Term, Term];
  for (const [P, Q] of [
    [x, y],
    [y, x],
  ] as const) {
    // P² − Q² as a polynomial (the coefficients square to 1), then look for its single-term form.
    const diff = normalize([
      { v: { a: 2 * P.v.a, b: 2 * P.v.b }, k: 1 },
      { v: { a: 2 * Q.v.a, b: 2 * Q.v.b }, k: -1 },
    ]);
    const s = simplify(diff, 2, cornerExpr);
    if (s.how !== 'pythagorean' || !s.single || s.single.k <= 0) continue;
    // Written P first in both factors, so the pair reads (P + Q)(P − Q).
    const signOf = (k: number): 1 | -1 => (k < 0 ? -1 : 1);
    const conjugate = sum([
      [signOf(P.k), termBody(P.v, 1, cornerExpr)],
      [signOf(-Q.k), termBody(Q.v, 1, cornerExpr)],
    ]);
    const sumExpr = sum([
      [signOf(P.k), termBody(P.v, 1, cornerExpr)],
      [signOf(Q.k), termBody(Q.v, 1, cornerExpr)],
    ]);
    return {
      product: { lhs: mul([group(sumExpr), group(conjugate)], false), rhs: s.expr },
      equivalent: frac(s.expr, conjugate),
      triangle: pythagoreanTriangle([{ a: 2 * P.v.a, b: 2 * P.v.b }, { a: 2 * Q.v.a, b: 2 * Q.v.b }, s.single.v]),
    };
  }
  return null;
}
