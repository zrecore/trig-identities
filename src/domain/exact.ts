// Exact unit-circle values at the special angles (multiples of 15°). Every sine and cosine there lies in the number
// field Q(√2, √3), so values are kept as a + b√2 + c√3 + d√6 with rational a, b, c, d. Products, quotients and
// powers of corners stay exact, including results off the hexagon (sin² 30° = 1/4), and print as math (√3/2).

import { CORNER_VECTOR, type Vec } from './lattice.ts';
import type { NodeId } from './hexagon.ts';
import { frac, mul, num, sum, type Expr } from './mathAst.ts';

/** A rational number n/d with d > 0, in lowest terms. */
export interface Rational {
  readonly n: number;
  readonly d: number;
}

/** An element of Q(√2, √3): coefficients of 1, √2, √3, √6. */
export type Exact = readonly [Rational, Rational, Rational, Rational];

/** The radicands of the basis, in coefficient order. */
const BASIS = [1, 2, 3, 6] as const;

/**
 * Greatest common divisor of two integers.
 * @param a - Integer.
 * @param b - Integer.
 * @returns gcd(|a|, |b|).
 */
function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) [x, y] = [y, x % y];
  return x || 1;
}

/**
 * A rational in lowest terms.
 * @param n - Numerator.
 * @param d - Denominator (non-zero).
 * @returns n/d normalized.
 * @throws {Error} For a zero denominator.
 */
export function q(n: number, d = 1): Rational {
  if (d === 0) throw new Error('zero denominator');
  const g = gcd(n, d) * Math.sign(d);
  return { n: n / g === 0 ? 0 : n / g, d: d / g };
}

const qadd = (a: Rational, b: Rational) => q(a.n * b.d + b.n * a.d, a.d * b.d);
const qmul = (a: Rational, b: Rational) => q(a.n * b.n, a.d * b.d);
const qneg = (a: Rational) => q(-a.n, a.d);
const ZERO = q(0);

/**
 * An exact value from its four coefficients.
 * @param a - Coefficient of 1.
 * @param b - Coefficient of √2.
 * @param c - Coefficient of √3.
 * @param d - Coefficient of √6.
 * @returns The value.
 */
export function ex(a: Rational = ZERO, b: Rational = ZERO, c: Rational = ZERO, d: Rational = ZERO): Exact {
  return [a, b, c, d];
}

/** The integer 1 as an exact value. */
export const EXACT_ONE: Exact = ex(q(1));

/**
 * Sum of two exact values.
 * @param x - Value.
 * @param y - Value.
 * @returns x + y.
 */
export function add(x: Exact, y: Exact): Exact {
  return [qadd(x[0], y[0]), qadd(x[1], y[1]), qadd(x[2], y[2]), qadd(x[3], y[3])];
}

/**
 * Product of two exact values (√2·√3 = √6, √2·√6 = 2√3, √3·√6 = 3√2, √k·√k = k).
 * @param x - Value.
 * @param y - Value.
 * @returns x · y.
 */
export function mulExact(x: Exact, y: Exact): Exact {
  // table[i][j] = [coefficient, basis index] of basis_i * basis_j
  const table: readonly (readonly (readonly [number, number])[])[] = [
    [
      [1, 0],
      [1, 1],
      [1, 2],
      [1, 3],
    ],
    [
      [1, 1],
      [2, 0],
      [1, 3],
      [2, 2],
    ],
    [
      [1, 2],
      [1, 3],
      [3, 0],
      [3, 1],
    ],
    [
      [1, 3],
      [2, 2],
      [3, 1],
      [6, 0],
    ],
  ];
  const out: Rational[] = [ZERO, ZERO, ZERO, ZERO];
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const [k, idx] = table[i]![j]!;
      out[idx] = qadd(out[idx]!, qmul(q(k), qmul(x[i]!, y[j]!)));
    }
  return out as unknown as Exact;
}

/**
 * Whether a value is exactly zero.
 * @param x - Value.
 * @returns True when every coefficient is 0.
 */
export function isZero(x: Exact): boolean {
  return x.every((c) => c.n === 0);
}

/**
 * Conjugate under √2 → −√2 (also flips √6).
 * @param x - Value.
 * @returns σ₂(x).
 */
function conj2(x: Exact): Exact {
  return [x[0], qneg(x[1]), x[2], qneg(x[3])];
}

/**
 * Conjugate under √3 → −√3 (also flips √6).
 * @param x - Value.
 * @returns σ₃(x).
 */
function conj3(x: Exact): Exact {
  return [x[0], x[1], qneg(x[2]), qneg(x[3])];
}

/**
 * Multiplicative inverse: x · σ₂(x) · σ₃(x) · σ₂σ₃(x) is rational, so 1/x = σ₂(x)σ₃(x)σ₂σ₃(x) / that norm.
 * @param x - Non-zero value.
 * @returns 1/x.
 * @throws {Error} For zero (a pole).
 */
export function inv(x: Exact): Exact {
  if (isZero(x)) throw new Error('division by zero');
  const others = mulExact(mulExact(conj2(x), conj3(x)), conj2(conj3(x)));
  const norm = mulExact(x, others)[0];
  const r = q(norm.d, norm.n);
  return others.map((c) => qmul(c, r)) as unknown as Exact;
}

/**
 * Numeric value of an exact value.
 * @param x - Value.
 * @returns The double.
 */
export function toNumber(x: Exact): number {
  return x.reduce((s, c, i) => s + (c.n / c.d) * Math.sqrt(BASIS[i]!), 0);
}

/** sin of 0°, 15°, …, 90° (index = degrees / 15). */
const SIN_Q1: readonly Exact[] = [
  ex(),
  ex(ZERO, q(-1, 4), ZERO, q(1, 4)), // (√6 − √2)/4
  ex(q(1, 2)),
  ex(ZERO, q(1, 2)), // √2/2
  ex(ZERO, ZERO, q(1, 2)), // √3/2
  ex(ZERO, q(1, 4), ZERO, q(1, 4)), // (√6 + √2)/4
  ex(q(1)),
];

/**
 * Whether an angle is a multiple of 15° (within rounding), and which.
 * @param theta - Angle in radians.
 * @returns The angle in whole degrees, or null.
 */
export function specialDegrees(theta: number): number | null {
  const deg = (theta * 180) / Math.PI;
  const k = Math.round(deg / 15);
  return Math.abs(deg - k * 15) < 1e-6 ? (((k * 15) % 360) + 360) % 360 : null;
}

/**
 * Exact sine at a multiple of 15°.
 * @param deg - Degrees, a multiple of 15 in [0, 360).
 * @returns sin(deg).
 */
function sinExact(deg: number): Exact {
  const d = ((deg % 360) + 360) % 360;
  const sign = d >= 180 ? -1 : 1;
  const r = d % 180;
  const ref = r > 90 ? 180 - r : r;
  const base = SIN_Q1[ref / 15]!;
  return sign > 0 ? base : (base.map(qneg) as unknown as Exact);
}

/**
 * Exact value of sin^a·cos^b at a special angle.
 * @param v - Exponent vector.
 * @param deg - Degrees, a multiple of 15.
 * @returns The value, or undefined at a pole.
 */
export function exactVec(v: Vec, deg: number): Exact | undefined {
  const s = sinExact(deg);
  const c = sinExact(90 - deg);
  const pow = (x: Exact, n: number): Exact | undefined => {
    if (n < 0 && isZero(x)) return undefined;
    const base = n < 0 ? inv(x) : x;
    let out = EXACT_ONE;
    for (let i = 0; i < Math.abs(n); i++) out = mulExact(out, base);
    return out;
  };
  const ps = pow(s, v.a);
  const pc = pow(c, v.b);
  return ps && pc ? mulExact(ps, pc) : undefined;
}

/**
 * Exact value of a hexagon node at an angle, when the angle is special.
 * @param node - Node.
 * @param theta - Angle in radians.
 * @returns The value, or undefined at a pole or at a non-special angle.
 */
export function exactNode(node: NodeId, theta: number): Exact | undefined {
  const deg = specialDegrees(theta);
  if (deg === null) return undefined;
  return node === 'one' ? EXACT_ONE : exactVec(CORNER_VECTOR[node], deg);
}

/**
 * Least common multiple of positive integers.
 * @param xs - Integers.
 * @returns lcm.
 */
function lcm(xs: readonly number[]): number {
  return xs.reduce((a, b) => (a * b) / gcd(a, b), 1);
}

/**
 * Prints an exact value as math over a common denominator. Positive terms come first ((√6 − √2)/4), and a minus is
 * pulled out only when every term is negative (−√3/2).
 * @param x - Value.
 * @returns The expression.
 */
export function exactExpr(x: Exact): Expr {
  if (isZero(x)) return num(0);
  const den = lcm(x.map((c) => c.d));
  const raw = x.map((c, i) => ({ k: (c.n * den) / c.d, radicand: BASIS[i]! })).filter((t) => t.k !== 0);
  const sign = raw.every((t) => t.k < 0) ? -1 : 1;
  const terms = raw.map((t) => ({ ...t, k: t.k * sign })).sort((p, r) => Number(r.k > 0) - Number(p.k > 0));
  const parts: (Expr | readonly [1 | -1, Expr])[] = terms.map((t) => {
    const mag = Math.abs(t.k);
    const body: Expr =
      t.radicand === 1
        ? num(mag)
        : mag === 1
          ? { kind: 'sqrt', n: t.radicand }
          : mul([num(mag), { kind: 'sqrt', n: t.radicand }], false);
    return t.k < 0 ? ([-1, body] as const) : body;
  });
  const numerator = parts.length === 1 && !Array.isArray(parts[0]) ? (parts[0] as Expr) : sum(parts);
  const value = den === 1 ? numerator : frac(numerator, num(den));
  return sign < 0 ? sum([[-1, value]]) : value;
}
