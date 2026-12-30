// The playground engine: multiply or divide hexagon nodes and chains of them, find where the result lands on the
// lattice, write it in its simplest corner form, and name the hexagon rule that produced it. Rule names are derived
// from the vector result and the operands' ring distance, never from a hand-written table.

import { ringDistance, type CornerId, type NodeId } from './hexagon.ts';
import { add, cornerForm, nodeAt, ONE, sub, vectorOf, type CornerPower, type Vec } from './lattice.ts';
import { fn, mul, num, sum, type Expr } from './mathAst.ts';
import { normalize, type ChainOp, type Poly } from './poly.ts';

/** A binary operation between functions. */
export type Op = 'mul' | 'div';

/**
 * Which hexagon rule explains a single combination.
 * - reciprocal: opposite corners multiply to 1, or 1 divided by a corner gives its opposite.
 * - product: two corners two steps apart multiply to the corner between them.
 * - quotient: a corner divided by its neighbour gives the next corner beyond the numerator.
 * - identity: a trivial step involving 1 or a corner divided by itself.
 * - off-hexagon: the result is not a hexagon node.
 */
export type RuleKind = 'reciprocal' | 'product' | 'quotient' | 'identity' | 'off-hexagon';

/** The outcome of combining two nodes. */
export interface Combination {
  /** Left operand. */
  readonly left: NodeId;
  /** Operation. */
  readonly op: Op;
  /** Right operand. */
  readonly right: NodeId;
  /** Exponent vector of the result. */
  readonly result: Vec;
  /** The node the result lands on, or null when off the hexagon. */
  readonly node: NodeId | null;
  /** The rule that explains it. */
  readonly rule: RuleKind;
}

/**
 * Applies an operation to two vectors.
 * @param x - Left vector.
 * @param op - 'mul' adds, 'div' subtracts.
 * @param y - Right vector.
 * @returns The result vector.
 */
export function apply(x: Vec, op: Op, y: Vec): Vec {
  return op === 'mul' ? add(x, y) : sub(x, y);
}

/**
 * Combines two hexagon nodes and classifies the step.
 * @param left - Left operand.
 * @param op - Operation.
 * @param right - Right operand.
 * @returns The combination with its rule.
 */
export function combine(left: NodeId, op: Op, right: NodeId): Combination {
  const result = apply(vectorOf(left), op, vectorOf(right));
  const node = nodeAt(result);
  return { left, op, right, result, node, rule: classify(left, op, right, node) };
}

/**
 * Names the rule for a combination from its operands and where it landed.
 * @param left - Left operand.
 * @param op - Operation.
 * @param right - Right operand.
 * @param node - Landing node, or null.
 * @returns The rule kind.
 */
function classify(left: NodeId, op: Op, right: NodeId, node: NodeId | null): RuleKind {
  if (node === null) return 'off-hexagon';
  if (left === 'one' || right === 'one') {
    // 1 ÷ corner = its opposite is the reciprocal rule; 1 × x, x × 1, x ÷ 1 are trivial.
    return left === 'one' && op === 'div' && right !== 'one' ? 'reciprocal' : 'identity';
  }
  const distance = ringDistance(left, right);
  if (op === 'mul') {
    if (node === 'one') return 'reciprocal';
    if (distance === 2) return 'product';
  } else {
    if (node === 'one') return 'identity';
    if (distance === 1) return 'quotient';
  }
  // Unreachable for the hexagon's vectors (tests prove every on-hexagon result is covered above).
  throw new Error(`unclassified combination ${left} ${op} ${right}`);
}

/** One step of a chain: an operation and the node it applies (× and ÷ bind tighter than + and −). */
export interface ChainStep {
  readonly op: ChainOp;
  readonly node: NodeId;
}

/** A playground chain: a first node followed by steps, evaluated left to right. */
export interface Chain {
  readonly first: NodeId;
  readonly steps: readonly ChainStep[];
}

/**
 * Whether a chain is a pure product (only × and ÷), so its result is a single lattice point.
 * @param chain - Chain.
 * @returns True without + or −.
 */
export function isProduct(chain: Chain): boolean {
  return chain.steps.every((s) => s.op === 'mul' || s.op === 'div');
}

/**
 * The exponent vector of a product chain (multiplication and division commute in the lattice).
 * @param chain - A chain with only × and ÷.
 * @returns Result vector.
 * @throws {Error} For a chain with + or − (use chainPoly).
 */
export function chainVector(chain: Chain): Vec {
  if (!isProduct(chain)) throw new Error('chainVector needs a product chain; use chainPoly for sums');
  return chain.steps.reduce((acc, s) => apply(acc, s.op as Op, vectorOf(s.node)), vectorOf(chain.first));
}

/** A product term of a chain with its sign. */
export interface SignedProduct {
  readonly sign: 1 | -1;
  readonly product: Chain;
}

/**
 * Splits a chain at + and − into its signed product terms (standard precedence).
 * @param chain - Chain.
 * @returns The terms in order.
 */
export function chainTerms(chain: Chain): readonly SignedProduct[] {
  const terms: { sign: 1 | -1; first: NodeId; steps: ChainStep[] }[] = [{ sign: 1, first: chain.first, steps: [] }];
  for (const s of chain.steps) {
    if (s.op === 'add' || s.op === 'sub') terms.push({ sign: s.op === 'add' ? 1 : -1, first: s.node, steps: [] });
    else terms[terms.length - 1]!.steps.push(s);
  }
  return terms.map((t) => ({ sign: t.sign, product: { first: t.first, steps: t.steps } }));
}

/**
 * The polynomial a chain evaluates to: each product term is a lattice point; like terms merge.
 * @param chain - Chain.
 * @returns The polynomial.
 */
export function chainPoly(chain: Chain): Poly {
  return normalize(chainTerms(chain).map((t) => ({ v: chainVector(t.product), k: t.sign })));
}

/**
 * Expression for a corner-power product, e.g. [sin², tan] → sin²θ·tan θ, or 1 for an empty product.
 * @param factors - Corner powers.
 * @returns The expression.
 */
export function cornerPowersExpr(factors: readonly CornerPower[]): Expr {
  const first = factors[0];
  if (first === undefined) return num(1);
  if (factors.length === 1) return fn(first.corner, first.power);
  return mul(
    factors.map((f) => fn(f.corner, f.power)),
    false,
  );
}

/**
 * Simplest expression for a lattice vector: the node name when on the hexagon, else the shortest corner-power form.
 * @param v - Vector.
 * @returns The expression.
 */
export function vectorExpr(v: Vec): Expr {
  return cornerPowersExpr(cornerForm(v));
}

/**
 * Expression for a hexagon node.
 * @param node - Node.
 * @returns fn(corner) or the constant 1.
 */
export function nodeExpr(node: NodeId): Expr {
  return node === 'one' ? num(1) : fn(node);
}

/**
 * A product chain as typed, e.g. sin θ × sec θ ÷ cos θ, built as nested products and fractions read left to right.
 * @param chain - A product chain.
 * @param leaf - Writes one node (the node name by default; exact values for the exact check).
 * @returns The expression.
 */
export function productExpr(chain: Chain, leaf: (n: NodeId) => Expr = nodeExpr): Expr {
  let expr = leaf(chain.first);
  let pending: Expr[] = [expr];
  for (const s of chain.steps) {
    if (s.op === 'mul') {
      pending.push(leaf(s.node));
      expr = mul(pending, true);
    } else {
      expr = { kind: 'frac', num: expr, den: leaf(s.node) };
      pending = [expr];
    }
  }
  return expr;
}

/**
 * A chain as typed, with + and − between its product terms (1 − sin θ, sin θ × sec θ + cos θ).
 * @param chain - Chain.
 * @param leaf - Writes one node.
 * @returns The expression.
 */
export function chainExpr(chain: Chain, leaf: (n: NodeId) => Expr = nodeExpr): Expr {
  const terms = chainTerms(chain);
  if (terms.length === 1) return productExpr(terms[0]!.product, leaf);
  return sum(terms.map((t) => [t.sign, productExpr(t.product, leaf)] as const));
}

/**
 * The center vector, re-exported for callers that need the empty product.
 */
export const IDENTITY_VECTOR = ONE;

/**
 * Corners whose product or quotient makes `target`: every pair (a, op, b) with a single on-hexagon step.
 * Used by the "which two corners make X?" challenge.
 * @param target - The node to make.
 * @param corners - Candidate corners.
 * @returns All matching combinations.
 */
export function waysToMake(target: NodeId, corners: readonly CornerId[]): readonly Combination[] {
  const out: Combination[] = [];
  for (const a of corners) {
    for (const b of corners) {
      for (const op of ['mul', 'div'] as const) {
        const c = combine(a, op, b);
        if (c.node === target && c.rule !== 'identity') out.push(c);
      }
    }
  }
  return out;
}
