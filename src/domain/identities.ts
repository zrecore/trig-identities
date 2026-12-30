// Generates the 27 identities the hexagon encodes, from the topology and the lattice rather than from a list:
// 6 reciprocals (opposite corners), 12 quotients (each corner, both ways round), 6 products (each corner from its
// two neighbours) and 3 Pythagorean identities (the downward triangles). Tests prove all 27 hold numerically.

import { opposite, neighbours, RING, step, TRIANGLES, type CornerId, type Direction, type NodeId } from './hexagon.ts';
import { eq, fn, frac, mul, num, sum, type Equation, type Expr } from './mathAst.ts';

/** The four families of identity, in the order the chapters teach them. */
export type IdentityKind = 'reciprocal' | 'quotient' | 'product' | 'pythagorean';

/** One identity with its family and the nodes it involves (for highlighting). */
export interface Identity {
  /** Stable id, e.g. "quotient:tan:cw". */
  readonly id: string;
  /** Family. */
  readonly kind: IdentityKind;
  /** The equation as displayed. */
  readonly equation: Equation;
  /** Nodes to highlight, the subject first. */
  readonly nodes: readonly NodeId[];
}

/**
 * Expression for a node raised to a power (the center prints as 1 regardless of power).
 * @param node - Node.
 * @param power - Integer power.
 * @returns The expression.
 */
function nodePow(node: NodeId, power: number): Expr {
  return node === 'one' ? num(1) : fn(node, power);
}

/**
 * The reciprocal identities: each corner is 1 over its opposite (6, both directions of 3 opposite pairs).
 * @returns Six identities.
 */
export function reciprocalIdentities(): readonly Identity[] {
  return RING.map((c) => {
    const o = opposite(c);
    return {
      id: `reciprocal:${c}`,
      kind: 'reciprocal' as const,
      equation: eq(fn(c), frac(num(1), fn(o))),
      nodes: [c, o],
    };
  });
}

/**
 * The quotient identities: going round the ring either way, a corner is the next corner over the one after
 * (tan = sin/cos clockwise, tan = sec/cosec counter-clockwise). 6 corners × 2 directions = 12.
 * @returns Twelve identities.
 */
export function quotientIdentities(): readonly Identity[] {
  const out: Identity[] = [];
  const directions: readonly Direction[] = ['cw', 'ccw'];
  for (const c of RING) {
    for (const d of directions) {
      const n1 = step(c, d);
      const n2 = step(n1, d);
      out.push({
        id: `quotient:${c}:${d}`,
        kind: 'quotient',
        equation: eq(fn(c), frac(fn(n1), fn(n2))),
        nodes: [c, n1, n2],
      });
    }
  }
  return out;
}

/**
 * The product identities: every corner is the product of its two neighbours (sin = tan × cos). 6 identities.
 * @returns Six identities.
 */
export function productIdentities(): readonly Identity[] {
  return RING.map((c) => {
    const [left, right] = neighbours(c);
    return {
      id: `product:${c}`,
      kind: 'product' as const,
      equation: eq(fn(c), mul([fn(left), fn(right)], false)),
      nodes: [c, left, right],
    };
  });
}

/**
 * The Pythagorean identities: in each downward triangle the two top nodes squared add to the bottom node squared.
 * @returns Three identities.
 */
export function pythagoreanIdentities(): readonly Identity[] {
  return TRIANGLES.map((t) => ({
    id: `pythagorean:${t.id}`,
    kind: 'pythagorean' as const,
    equation: eq(sum([nodePow(t.top[0], 2), nodePow(t.top[1], 2)]), nodePow(t.bottom, 2)),
    nodes: [t.top[0], t.top[1], t.bottom],
  }));
}

/**
 * All 27 identities in teaching order.
 * @returns Reciprocals, quotients, products, Pythagorean.
 */
export function allIdentities(): readonly Identity[] {
  return [...reciprocalIdentities(), ...quotientIdentities(), ...productIdentities(), ...pythagoreanIdentities()];
}

/**
 * The product form of a reciprocal pair, as chapter 01 shows it: corner × opposite = 1.
 * @param corner - A corner.
 * @returns The equation.
 */
export function reciprocalProductForm(corner: CornerId): Equation {
  return eq(mul([fn(corner), fn(opposite(corner))], true), num(1));
}
