// The exponent lattice behind the hexagon. Every corner is a power product sinᵃθ·cosᵇθ, written as the integer
// vector (a, b). Multiplying functions adds vectors and dividing subtracts them, so all reciprocal, quotient and
// product identities are vector arithmetic. One fixed linear map sends the lattice onto the hexagon's plane so that
// the six corner vectors land exactly on the video's corner positions (the center (0, 0) is the constant 1).

import { RING, type CornerId, type NodeId } from './hexagon.ts';

/** Exponents of sin and cos: the function sin^a(θ)·cos^b(θ). */
export interface Vec {
  /** Exponent of sin θ. */
  readonly a: number;
  /** Exponent of cos θ. */
  readonly b: number;
}

/** The exponent vector of each corner (tan = sin/cos = (1, −1), cosec = 1/sin = (−1, 0), and so on). */
export const CORNER_VECTOR: Readonly<Record<CornerId, Vec>> = {
  sin: { a: 1, b: 0 },
  cos: { a: 0, b: 1 },
  cot: { a: -1, b: 1 },
  cosec: { a: -1, b: 0 },
  sec: { a: 0, b: -1 },
  tan: { a: 1, b: -1 },
};

/** The center node, the constant 1 = sin⁰·cos⁰. */
export const ONE: Vec = { a: 0, b: 0 };

/**
 * Exponent vector of a hexagon node.
 * @param node - A corner or 'one'.
 * @returns Its vector.
 */
export function vectorOf(node: NodeId): Vec {
  return node === 'one' ? ONE : CORNER_VECTOR[node];
}

/**
 * Sum of two vectors (the product of the two functions).
 * @param x - First vector.
 * @param y - Second vector.
 * @returns x + y.
 */
export function add(x: Vec, y: Vec): Vec {
  return { a: x.a + y.a, b: x.b + y.b };
}

/**
 * Difference of two vectors (the quotient of the two functions).
 * @param x - Numerator vector.
 * @param y - Denominator vector.
 * @returns x − y.
 */
export function sub(x: Vec, y: Vec): Vec {
  return { a: x.a - y.a, b: x.b - y.b };
}

/**
 * Integer multiple of a vector (a power of the function).
 * @param x - Vector.
 * @param k - Integer factor.
 * @returns k·x.
 */
export function scale(x: Vec, k: number): Vec {
  return { a: x.a * k, b: x.b * k };
}

/**
 * Exact equality of two vectors.
 * @param x - First vector.
 * @param y - Second vector.
 * @returns True when both exponents match.
 */
export function equals(x: Vec, y: Vec): boolean {
  return x.a === y.a && x.b === y.b;
}

/**
 * The hexagon node a vector lands on, if any.
 * @param v - Exponent vector.
 * @returns The corner, 'one' for (0, 0), or null for a point off the hexagon.
 */
export function nodeAt(v: Vec): NodeId | null {
  if (equals(v, ONE)) return 'one';
  for (const corner of RING) if (equals(CORNER_VECTOR[corner], v)) return corner;
  return null;
}

/** A point on the hexagon's plane, in units of the hexagon's circumradius. */
export interface PlanePoint {
  /** Rightward coordinate. */
  readonly x: number;
  /** Upward coordinate. */
  readonly y: number;
}

/** Angle of the sin corner on the plane (top-left of a flat-sided hexagon), in radians. */
const SIN_ANGLE = (2 * Math.PI) / 3;
/** Angle of the cos corner on the plane (top-right), in radians. */
const COS_ANGLE = Math.PI / 3;

/**
 * Maps a lattice vector to the hexagon's plane: sin goes to 120°, cos to 60°, linearly. The other four corners
 * then fall on 0°, 300°, 240° and 180° (cot, cosec, sec, tan), which is the video's layout; tests pin this.
 * @param v - Exponent vector.
 * @returns Its position, where the corners lie on the unit circle.
 */
export function toPlane(v: Vec): PlanePoint {
  return {
    x: v.a * Math.cos(SIN_ANGLE) + v.b * Math.cos(COS_ANGLE),
    y: v.a * Math.sin(SIN_ANGLE) + v.b * Math.sin(COS_ANGLE),
  };
}

/** One factor of a corner-power product: corner^power with power ≥ 1. */
export interface CornerPower {
  /** The corner function. */
  readonly corner: CornerId;
  /** Its positive integer power. */
  readonly power: number;
}

/**
 * Writes a vector as the shortest product of powers of at most two ADJACENT corners: every lattice point lies in
 * the 60° sector between two adjacent corner vectors, and adjacent corner vectors form a basis of determinant 1,
 * so the non-negative integer decomposition is unique. Examples: (2, 0) = sin², (1, −2) = tan·sec.
 * @param v - Exponent vector.
 * @returns Factors in RING order (empty for the constant 1).
 */
export function cornerForm(v: Vec): readonly CornerPower[] {
  if (equals(v, ONE)) return [];
  for (let i = 0; i < RING.length; i++) {
    const u = RING[i];
    const w = RING[(i + 1) % RING.length];
    if (u === undefined || w === undefined) continue;
    const uv = CORNER_VECTOR[u];
    const wv = CORNER_VECTOR[w];
    // Solve v = m·uv + n·wv by Cramer's rule; det is ±1 for adjacent corners, so m and n are integers.
    const det = uv.a * wv.b - uv.b * wv.a;
    const m = (v.a * wv.b - v.b * wv.a) / det;
    const n = (uv.a * v.b - uv.b * v.a) / det;
    if (m >= 0 && n >= 0) {
      const factors: CornerPower[] = [];
      if (m > 0) factors.push({ corner: u, power: m });
      if (n > 0) factors.push({ corner: w, power: n });
      // Ring order (sin first) so the sector that wraps from tan to sin still reads "sin θ tan θ".
      return factors.sort((x, y) => RING.indexOf(x.corner) - RING.indexOf(y.corner));
    }
  }
  throw new Error(`no sector contains (${v.a}, ${v.b})`);
}

/**
 * Size of a vector in lattice steps (hex distance from the center): the total power in its corner form.
 * @param v - Exponent vector.
 * @returns 0 for the center, 1 for a corner, 2 for the next ring, and so on.
 */
export function ringNumber(v: Vec): number {
  return cornerForm(v).reduce((sum, f) => sum + f.power, 0);
}
