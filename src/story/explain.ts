// Turns playground chains into what the learner sees and hears: the equation (as typed = simplest form), the rule
// that explains the latest step, the numeric check at the current angle (with exact unit-circle values at multiples
// of 15°), and the live-region sentence. Products land on lattice points; sums (+, −) are polynomials over them.

import {
  chainExpr,
  chainPoly,
  chainTerms,
  chainVector,
  combine,
  isProduct,
  vectorExpr,
  type Chain,
  type RuleKind,
} from '../domain/combine.ts';
import { evalNode, formatValue } from '../domain/evaluate.ts';
import { exactExpr, exactNode, specialDegrees } from '../domain/exact.ts';
import { nodeAt, type Vec } from '../domain/lattice.ts';
import { eq, equationSpeech, equationText, num, toText, type Equation, type Expr } from '../domain/mathAst.ts';
import { conjugateForm, polyEval, polyExactExpr, pythagoreanTriangle, simplify } from '../domain/poly.ts';
import type { PythagoreanTriangle } from '../domain/hexagon.ts';

/** Rule of the latest step: the hexagon rules for products; 'sum' or 'pythagorean' once + or − are involved. */
export type StepRule = RuleKind | 'chain' | 'sum' | 'like-terms' | 'pythagorean' | 'conjugate';

/** Everything the UI shows for a chain. */
export interface ChainExplanation {
  /** The chain as typed = its simplest form (rhs null when the typed form is already simplest, e.g. 1 − sin θ). */
  readonly equation: Equation;
  /** The single lattice point the result equals, or null for a sum that does not collapse. */
  readonly result: Vec | null;
  readonly onHexagon: boolean;
  readonly rule: StepRule | null;
  /** Short rule sentence for the callout. */
  readonly ruleText: string;
  /** Values of each operand and the result at θ, e.g. "0.500 × 1.155 = 0.577". */
  readonly numericCheck: string;
  /** The same check in exact unit-circle values (1/2 × 2√3/3 = √3/3) at multiples of 15°, else null. */
  readonly exactCheck: Equation | null;
  /** The hexagon triangle whose Pythagorean identity this step uses (filled on the hexagon), or null. */
  readonly triangle: PythagoreanTriangle['id'] | null;
  /** Equivalent forms found for a sum that does not collapse (its conjugate form and the product proving it). */
  readonly equivalents: readonly Equation[];
  /** Full spoken sentence for the live region. */
  readonly speech: string;
}

/** Callout sentence per rule. */
const RULE_TEXT: Readonly<Record<StepRule, string>> = {
  reciprocal: 'Opposite corners: the reciprocal rule',
  product: 'Two corners apart: their middle neighbour (product rule)',
  quotient: 'Next door: going round the hexagon (quotient rule)',
  identity: 'Multiplying or dividing by 1 changes nothing',
  'off-hexagon': 'Off the hexagon: written with the nearest corners',
  chain: 'Back on the hexagon',
  sum: 'A sum: no single corner equals it',
  'like-terms': 'Like terms combine',
  pythagorean: 'It collapses to one term: a Pythagorean triangle',
  conjugate: 'Times its conjugate, a Pythagorean triangle collapses it',
};

/** Spoken rule names appended to announcements. */
const RULE_SPOKEN: Readonly<Record<StepRule, string>> = {
  reciprocal: 'by the reciprocal rule',
  product: 'by the neighbours rule',
  quotient: 'by the going round rule',
  identity: 'unchanged',
  'off-hexagon': 'off the hexagon',
  chain: 'back on the hexagon',
  sum: 'a sum',
  'like-terms': 'like terms combined',
  pythagorean: 'by a Pythagorean triangle',
  conjugate: 'which equals its conjugate form',
};

/** Symbols for the numeric check. */
const OP_SYMBOL = { mul: '×', div: '÷', add: '+', sub: '−' } as const;

/**
 * The rule for the last step of a product chain.
 * @param chain - A product chain with at least one step.
 * @returns The rule, or null for a chain with no steps.
 */
export function lastStepRule(chain: Chain): StepRule | null {
  const last = chain.steps[chain.steps.length - 1];
  if (!last) return null;
  const before: Chain = { first: chain.first, steps: chain.steps.slice(0, -1) };
  const prevNode = nodeAt(chainVector(before));
  if (prevNode !== null && (last.op === 'mul' || last.op === 'div')) return combine(prevNode, last.op, last.node).rule;
  return nodeAt(chainVector(chain)) !== null ? 'chain' : 'off-hexagon';
}

/**
 * Explains a chain at an angle.
 * @param chain - The chain.
 * @param theta - Angle in radians for the numeric check.
 * @returns The explanation.
 */
export function explainChain(chain: Chain, theta: number): ChainExplanation {
  const typed = chainExpr(chain);
  let rhs: Expr | null;
  let result: Vec | null;
  let rule: StepRule | null;
  const equivalents: Equation[] = [];
  let triangle: PythagoreanTriangle['id'] | null = null;
  if (isProduct(chain)) {
    result = chainVector(chain);
    rhs = vectorExpr(result);
    rule = lastStepRule(chain);
  } else {
    const poly = chainPoly(chain);
    const simple = simplify(poly, chainTerms(chain).length, vectorExpr);
    result = simple.vector;
    rhs = toText(simple.expr) === toText(typed) ? null : simple.expr;
    rule = simple.how === 'pythagorean' ? 'pythagorean' : simple.how === 'like-terms' ? 'like-terms' : 'sum';
    if (simple.how === 'pythagorean' && simple.single)
      triangle = pythagoreanTriangle([...poly.map((t) => t.v), simple.single.v]);
    if (simple.single === null) {
      const c = conjugateForm(poly, vectorExpr);
      if (c) {
        rule = 'conjugate';
        rhs = c.equivalent;
        triangle = c.triangle;
        equivalents.push({ lhs: c.product.lhs, rhs: c.product.rhs });
      }
    }
  }
  const equation: Equation = { lhs: typed, rhs };
  const operands = [chain.first, ...chain.steps.map((s) => s.node)].map((n) => formatValue(evalNode(n, theta)));
  const lhsText = operands.map((v, i) => (i === 0 ? v : `${OP_SYMBOL[chain.steps[i - 1]!.op]} ${v}`)).join(' ');
  const numericCheck = `${lhsText} = ${formatValue(polyEval(chainPoly(chain), theta))}`;
  const speech = equationSpeech(equation) + (rule ? `, ${RULE_SPOKEN[rule]}` : '');
  return {
    equation,
    result,
    onHexagon: result !== null && nodeAt(result) !== null,
    rule,
    ruleText: rule ? RULE_TEXT[rule] : 'Tap more corners',
    numericCheck,
    exactCheck: exactCheckFor(chain, theta),
    triangle,
    equivalents,
    speech,
  };
}

/**
 * The numeric check written in exact values, when every operand and the result have one.
 * @param chain - Chain.
 * @param theta - Angle.
 * @returns The equation, or null at a non-special angle or a pole.
 */
function exactCheckFor(chain: Chain, theta: number): Equation | null {
  const deg = specialDegrees(theta);
  if (deg === null) return null;
  const nodes = [chain.first, ...chain.steps.map((s) => s.node)];
  if (nodes.some((n) => exactNode(n, theta) === undefined)) return null;
  const r = polyExactExpr(chainPoly(chain), deg);
  if (r === null) return null;
  return eq(
    chainExpr(chain, (n) => {
      const e = exactNode(n, theta);
      return e ? exactExpr(e) : num(0);
    }),
    r,
  );
}

/**
 * Plain text of a chain's equation (tests and the DOM mirror).
 * @param chain - The chain.
 * @returns Text such as "sin θ × sec θ = tan θ", or just "1 − sin θ" when it is already simplest.
 */
export function chainEquationText(chain: Chain): string {
  return equationText(explainChain(chain, 0.5).equation);
}
