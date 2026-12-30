// Numeric values of hexagon nodes, lattice vectors and expression trees at an angle θ, with poles reported as
// undefined instead of as huge or infinite numbers. Used by value mode, the playground's numeric check and the
// verifier.

import { MAX_DISPLAY_MAGNITUDE, POLE_EPSILON, DISPLAY_DECIMALS } from '../config/numeric.ts';
import type { CornerId, NodeId } from './hexagon.ts';
import { CORNER_VECTOR, type Vec } from './lattice.ts';
import type { Expr } from './mathAst.ts';

/**
 * Value of sin^a(θ)·cos^b(θ).
 * @param v - Exponent vector.
 * @param theta - Angle in radians.
 * @returns The value, or undefined at a pole (a base near zero raised to a negative power).
 */
export function evalVec(v: Vec, theta: number): number | undefined {
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  if ((v.a < 0 && Math.abs(s) < POLE_EPSILON) || (v.b < 0 && Math.abs(c) < POLE_EPSILON)) return undefined;
  const value = s ** v.a * c ** v.b;
  return Number.isFinite(value) ? value : undefined;
}

/**
 * Value of a corner function.
 * @param corner - Corner.
 * @param theta - Angle in radians.
 * @returns The value, or undefined at a pole.
 */
export function evalCorner(corner: CornerId, theta: number): number | undefined {
  return evalVec(CORNER_VECTOR[corner], theta);
}

/**
 * Value of any hexagon node (the center is 1).
 * @param node - Node.
 * @param theta - Angle in radians.
 * @returns The value, or undefined at a pole.
 */
export function evalNode(node: NodeId, theta: number): number | undefined {
  return node === 'one' ? 1 : evalCorner(node, theta);
}

/**
 * Value of an expression tree. The variable x of the exam example is evaluated at the same angle.
 * @param e - Expression.
 * @param theta - Angle in radians.
 * @returns The value, or undefined if any part is undefined or a denominator is near zero.
 * @throws {Error} For the "?" placeholder, which has no value.
 */
export function evalExpr(e: Expr, theta: number): number | undefined {
  switch (e.kind) {
    case 'fn': {
      const base = evalCorner(e.fn, theta);
      return base === undefined ? undefined : base ** e.power;
    }
    case 'num':
      return e.value;
    case 'unknown':
      throw new Error('cannot evaluate the "?" placeholder');
    case 'mul': {
      let product = 1;
      for (const f of e.factors) {
        const v = evalExpr(f, theta);
        if (v === undefined) return undefined;
        product *= v;
      }
      return product;
    }
    case 'frac': {
      const n = evalExpr(e.num, theta);
      const d = evalExpr(e.den, theta);
      if (n === undefined || d === undefined || Math.abs(d) < POLE_EPSILON) return undefined;
      return n / d;
    }
    case 'sum': {
      let total = 0;
      for (const t of e.terms) {
        const v = evalExpr(t.expr, theta);
        if (v === undefined) return undefined;
        total += t.sign * v;
      }
      return total;
    }
    case 'group':
      return evalExpr(e.inner, theta);
    case 'sqrt':
      return Math.sqrt(e.n);
  }
}

/**
 * Formats a value for display with the configured precision; poles and runaway values read "undefined".
 * Negative zero prints as 0.
 * @param value - Number or undefined.
 * @returns e.g. "0.577" or "undefined".
 */
export function formatValue(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value) || Math.abs(value) > MAX_DISPLAY_MAGNITUDE) return 'undefined';
  const text = value.toFixed(DISPLAY_DECIMALS);
  return /^-0\.?0*$/.test(text) ? text.slice(1) : text;
}
