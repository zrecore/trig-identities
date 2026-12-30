// A small expression tree for the identities shown on screen: function powers, the constant 1, products,
// fractions, sums and equations. One tree feeds three outputs: the 3D glyph layout, the plain text that tests
// compare, and the spoken text for screen readers (so the three can never disagree).

import type { CornerId } from './hexagon.ts';

/** The angle variable printed after a function name (θ in the lessons, x in the exam example). */
export type AngleVar = 'θ' | 'x';

/** A trig function raised to an integer power, e.g. sin²θ (power 2) or cos θ (power 1). */
export interface FnNode {
  readonly kind: 'fn';
  /** Which function. */
  readonly fn: CornerId;
  /** Integer power; 1 prints no superscript. */
  readonly power: number;
  /** The angle variable. */
  readonly arg: AngleVar;
}

/** An integer constant (1 for the center, 2 in the exam quadratic). */
export interface NumNode {
  readonly kind: 'num';
  /** The value; printed as an integer. */
  readonly value: number;
}

/** A placeholder answer slot, printed as "?". */
export interface UnknownNode {
  readonly kind: 'unknown';
}

/** A product of factors; `explicit` prints "×" between them, otherwise they are juxtaposed (tan θ cos θ). */
export interface MulNode {
  readonly kind: 'mul';
  readonly factors: readonly Expr[];
  readonly explicit: boolean;
}

/** A stacked fraction. */
export interface FracNode {
  readonly kind: 'frac';
  readonly num: Expr;
  readonly den: Expr;
}

/** A sum or difference; each term carries its sign. */
export interface SumNode {
  readonly kind: 'sum';
  readonly terms: readonly { readonly sign: 1 | -1; readonly expr: Expr }[];
}

/** A square root of a positive integer, e.g. √3 (exact unit-circle values). */
export interface SqrtNode {
  readonly kind: 'sqrt';
  /** The radicand. */
  readonly n: number;
}

/** A parenthesized group, e.g. (sec²x − 1). */
export interface GroupNode {
  readonly kind: 'group';
  readonly inner: Expr;
}

/** Any expression. */
export type Expr = FnNode | NumNode | UnknownNode | MulNode | FracNode | SumNode | GroupNode | SqrtNode;

/** An equation lhs = rhs, or a lone expression (rhs null) when there is nothing simpler to equate it to. */
export interface Equation {
  readonly lhs: Expr;
  readonly rhs: Expr | null;
}

/**
 * Builds a function node.
 * @param fn - Function.
 * @param power - Integer power (default 1).
 * @param arg - Angle variable (default θ).
 * @returns The node.
 */
export function fn(fn: CornerId, power = 1, arg: AngleVar = 'θ'): FnNode {
  return { kind: 'fn', fn, power, arg };
}

/**
 * Builds an integer constant node.
 * @param value - Integer value.
 * @returns The node.
 */
export function num(value: number): NumNode {
  return { kind: 'num', value };
}

/** The "?" answer slot. */
export const UNKNOWN: UnknownNode = { kind: 'unknown' };

/**
 * Builds a product.
 * @param factors - Factors in order.
 * @param explicit - Print "×" between factors (default true).
 * @returns The node.
 */
export function mul(factors: readonly Expr[], explicit = true): MulNode {
  return { kind: 'mul', factors, explicit };
}

/**
 * Builds a fraction.
 * @param numerator - Top.
 * @param denominator - Bottom.
 * @returns The node.
 */
export function frac(numerator: Expr, denominator: Expr): FracNode {
  return { kind: 'frac', num: numerator, den: denominator };
}

/**
 * Builds a sum from terms; pass [-1, expr] for a subtracted term.
 * @param terms - Expressions, or [sign, expression] pairs.
 * @returns The node.
 */
export function sum(terms: readonly (Expr | readonly [1 | -1, Expr])[]): SumNode {
  return {
    kind: 'sum',
    terms: terms.map((t) => (isSigned(t) ? { sign: t[0], expr: t[1] } : { sign: 1 as const, expr: t })),
  };
}

/**
 * Whether a sum term was given as a [sign, expression] pair.
 * @param t - A term.
 * @returns True for a pair.
 */
function isSigned(t: Expr | readonly [1 | -1, Expr]): t is readonly [1 | -1, Expr] {
  return Array.isArray(t);
}

/**
 * Wraps an expression in parentheses.
 * @param inner - Expression.
 * @returns The node.
 */
export function group(inner: Expr): GroupNode {
  return { kind: 'group', inner };
}

/**
 * Builds an equation.
 * @param lhs - Left side.
 * @param rhs - Right side.
 * @returns The equation.
 */
export function eq(lhs: Expr, rhs: Expr): Equation {
  return { lhs, rhs };
}

/** Unicode superscript digits and minus, for plain-text output. */
const SUPERSCRIPT: Readonly<Record<string, string>> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '-': '⁻',
};

/**
 * Formats an integer as Unicode superscript characters.
 * @param n - Integer.
 * @returns e.g. "²" or "⁻¹".
 */
export function superscript(n: number): string {
  return String(n)
    .split('')
    .map((c) => SUPERSCRIPT[c] ?? c)
    .join('');
}

/**
 * Plain-text rendering used by tests and the DOM mirror, e.g. "tan θ = sin θ / cos θ". Fractions print with " / ";
 * a fraction inside a product is parenthesized.
 * @param e - Expression.
 * @returns Text.
 */
export function toText(e: Expr): string {
  switch (e.kind) {
    case 'fn':
      return `${e.fn}${e.power === 1 ? '' : superscript(e.power)} ${e.arg}`;
    case 'num':
      return String(e.value);
    case 'unknown':
      return '?';
    case 'mul':
      return e.factors
        .map((f, i) => {
          const text = f.kind === 'frac' || f.kind === 'sum' ? `(${toText(f)})` : toText(f);
          if (i === 0) return text;
          // A coefficient before a root (2√3) and brackets side by side ((a)(b)) are written without a gap.
          const prev = e.factors[i - 1];
          const tight = isCoefficient(prev, f) || prev?.kind === 'group' || f.kind === 'group';
          const glue = e.explicit ? ' × ' : tight ? '' : ' ';
          return glue + text;
        })
        .join('');
    case 'frac':
      return `${wrapForFrac(e.num)} / ${wrapForFrac(e.den)}`;
    case 'sum':
      return e.terms
        .map((t, i) => (i === 0 ? (t.sign < 0 ? '−' : '') : t.sign < 0 ? ' − ' : ' + ') + toText(t.expr))
        .join('');
    case 'group':
      return `(${toText(e.inner)})`;
    case 'sqrt':
      return `√${e.n}`;
  }
}

/**
 * Whether two adjacent factors form a coefficient and its root (2√3), which print without a gap or parentheses.
 * @param prev - Previous factor.
 * @param next - Next factor.
 * @returns True for a number followed by a root.
 */
export function isCoefficient(prev: Expr | undefined, next: Expr): boolean {
  return prev?.kind === 'num' && next.kind === 'sqrt';
}

/**
 * Parenthesizes compound fraction parts so the flat "/" form stays unambiguous.
 * @param e - Numerator or denominator.
 * @returns Text.
 */
function wrapForFrac(e: Expr): string {
  const coefficientRoot = e.kind === 'mul' && e.factors.length === 2 && isCoefficient(e.factors[0], e.factors[1]!);
  return e.kind === 'sum' || e.kind === 'frac' || (e.kind === 'mul' && e.factors.length > 1 && !coefficientRoot)
    ? `(${toText(e)})`
    : toText(e);
}

/**
 * Plain-text rendering of an equation.
 * @param q - Equation.
 * @returns "lhs = rhs".
 */
export function equationText(q: Equation): string {
  return q.rhs === null ? toText(q.lhs) : `${toText(q.lhs)} = ${toText(q.rhs)}`;
}

/** Spoken names: screen readers get full names ("cosecant"), the screen shows the video's short forms. */
const SPOKEN_FN: Readonly<Record<CornerId, string>> = {
  sin: 'sine',
  cos: 'cosine',
  tan: 'tangent',
  cot: 'cotangent',
  sec: 'secant',
  cosec: 'cosecant',
};

/** Spoken names of the angle variables. */
const SPOKEN_ARG: Readonly<Record<AngleVar, string>> = { θ: 'theta', x: 'x' };

/** Spoken words for small integers (used for constants and powers). */
const SPOKEN_NUMBER: readonly string[] = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
];

/**
 * Spoken form of an integer.
 * @param n - Integer.
 * @returns Words for 0 to 9, digits otherwise; negatives are prefixed "minus".
 */
function spokenNumber(n: number): string {
  if (n < 0) return `minus ${spokenNumber(-n)}`;
  return SPOKEN_NUMBER[n] ?? String(n);
}

/**
 * Spoken rendering for the live region, e.g. "tangent theta equals sine theta over cosine theta".
 * @param e - Expression.
 * @returns Words.
 */
export function toSpeech(e: Expr): string {
  switch (e.kind) {
    case 'fn': {
      const name = SPOKEN_FN[e.fn];
      const arg = SPOKEN_ARG[e.arg];
      if (e.power === 1) return `${name} ${arg}`;
      if (e.power === 2) return `${name} squared ${arg}`;
      return `${name} to the power ${spokenNumber(e.power)} ${arg}`;
    }
    case 'num':
      return spokenNumber(e.value);
    case 'unknown':
      return 'what';
    case 'mul':
      return e.factors.map(toSpeech).join(' times ');
    case 'frac':
      return `${toSpeech(e.num)} over ${toSpeech(e.den)}`;
    case 'sum':
      return e.terms
        .map((t, i) => (i === 0 ? (t.sign < 0 ? 'minus ' : '') : t.sign < 0 ? ' minus ' : ' plus ') + toSpeech(t.expr))
        .join('');
    case 'group':
      return toSpeech(e.inner);
    case 'sqrt':
      return `root ${spokenNumber(e.n)}`;
  }
}

/**
 * Spoken rendering of an equation.
 * @param q - Equation.
 * @returns "lhs equals rhs".
 */
export function equationSpeech(q: Equation): string {
  return q.rhs === null ? toSpeech(q.lhs) : `${toSpeech(q.lhs)} equals ${toSpeech(q.rhs)}`;
}
