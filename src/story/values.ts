// How a value is shown: its decimal, and alongside it the exact unit-circle value when the angle is a multiple of
// 15° (√3/2 ≈ 0.866). Integers show once (1, not 1 ≈ 1.000).

import { evalVec, formatValue } from '../domain/evaluate.ts';
import { exactExpr, exactVec, specialDegrees, toNumber } from '../domain/exact.ts';
import { vectorOf, type Vec } from '../domain/lattice.ts';
import type { NodeId } from '../domain/hexagon.ts';
import { toSpeech, toText, type Expr } from '../domain/mathAst.ts';

/** A value ready to display. */
export interface ValueDisplay {
  /** Decimal text ("0.866", or "undefined" at a pole). */
  readonly decimal: string;
  /** Exact value as math, or null when the angle is not special or at a pole. */
  readonly exact: Expr | null;
  /** Exact value as text ("√3 / 2"), or null. */
  readonly exactText: string | null;
  /** Whether the exact value is an integer (then the decimal adds nothing). */
  readonly integer: boolean;
  /** "√3 / 2 ≈ 0.866", "0.643" or "undefined". */
  readonly text: string;
  /** Spoken form for the live region. */
  readonly speech: string;
}

/**
 * Display of sin^a·cos^b at an angle.
 * @param v - Exponent vector.
 * @param theta - Angle in radians.
 * @returns The display.
 */
export function vecValue(v: Vec, theta: number): ValueDisplay {
  const decimal = formatValue(evalVec(v, theta));
  const deg = specialDegrees(theta);
  const e = deg === null ? undefined : exactVec(v, deg);
  if (!e) return { decimal, exact: null, exactText: null, integer: false, text: decimal, speech: decimal };
  const expr = exactExpr(e);
  const exactText = toText(expr);
  const integer = Number.isInteger(toNumber(e)) && !exactText.includes('√') && !exactText.includes('/');
  return {
    decimal,
    exact: expr,
    exactText,
    integer,
    text: integer ? exactText : `${exactText} ≈ ${decimal}`,
    speech: integer ? toSpeech(expr) : `${toSpeech(expr)}, about ${decimal}`,
  };
}

/**
 * Display of a hexagon node at an angle.
 * @param node - Node.
 * @param theta - Angle in radians.
 * @returns The display.
 */
export function nodeValue(node: NodeId, theta: number): ValueDisplay {
  return vecValue(vectorOf(node), theta);
}
