// Lays out plain text runs and math expression trees into positioned glyphs and fraction bars, in em units with the
// origin at the left end of the baseline. Pure and deterministic, so it is unit-tested without a GPU; the 3D text
// component turns the result into geometry.

import {
  FRACTION_GAP_EM,
  FRACTION_OVERHANG_EM,
  FRACTION_SCALE,
  MATH_AXIS_EM,
  MEDIUM_SPACE_EM,
  RULE_THICKNESS_EM,
  SUPERSCRIPT_RAISE_EM,
  SUPERSCRIPT_SCALE,
  TEXT_DEPTH_EM,
  TEXT_HEIGHT_EM,
  THICK_SPACE_EM,
  THIN_SPACE_EM,
  RADICAL_GAP_EM,
  RADICAL_WIDTH_EM,
} from '../config/typography.ts';
import { isCoefficient, type Equation, type Expr } from '../domain/mathAst.ts';
import { glyphFor, type FontRole } from './fontData.ts';

/** A glyph placed at (x, y) with a size multiplier (1 = the layout's font size). */
export interface PlacedGlyph {
  readonly role: FontRole;
  readonly char: string;
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

/** A horizontal bar (fraction rule), left edge x, vertical center y. */
export interface PlacedRule {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly thickness: number;
}

/** A polyline stroke (the radical sign), points in em, with a thickness. */
export interface PlacedStroke {
  readonly points: readonly (readonly [number, number])[];
  readonly thickness: number;
}

/** A laid-out box: content plus its extent (width; height above and depth below the baseline). */
export interface Box {
  readonly glyphs: readonly PlacedGlyph[];
  readonly rules: readonly PlacedRule[];
  readonly strokes: readonly PlacedStroke[];
  readonly width: number;
  readonly ascent: number;
  readonly descent: number;
}

/** The empty box. */
const EMPTY: Box = { glyphs: [], rules: [], strokes: [], width: 0, ascent: 0, descent: 0 };

/**
 * Moves and scales a box.
 * @param b - Box.
 * @param dx - Horizontal shift (em).
 * @param dy - Vertical shift (em).
 * @param s - Scale factor applied before shifting (default 1).
 * @returns The transformed box.
 */
export function transform(b: Box, dx: number, dy: number, s = 1): Box {
  return {
    glyphs: b.glyphs.map((g) => ({ ...g, x: g.x * s + dx, y: g.y * s + dy, size: g.size * s })),
    rules: b.rules.map((r) => ({ x: r.x * s + dx, y: r.y * s + dy, width: r.width * s, thickness: r.thickness * s })),
    strokes: b.strokes.map((k) => ({
      points: k.points.map(([x, y]) => [x * s + dx, y * s + dy] as const),
      thickness: k.thickness * s,
    })),
    width: b.width * s,
    ascent: Math.max(0, b.ascent * s + dy),
    descent: Math.max(0, b.descent * s - dy),
  };
}

/**
 * Places boxes side by side with optional gaps.
 * @param parts - Boxes, or numbers meaning horizontal space in em.
 * @returns The combined box.
 */
export function hbox(parts: readonly (Box | number)[]): Box {
  let x = 0;
  const glyphs: PlacedGlyph[] = [];
  const rules: PlacedRule[] = [];
  const strokes: PlacedStroke[] = [];
  let ascent = 0;
  let descent = 0;
  for (const p of parts) {
    if (typeof p === 'number') {
      x += p;
      continue;
    }
    const moved = transform(p, x, 0);
    glyphs.push(...moved.glyphs);
    rules.push(...moved.rules);
    strokes.push(...moved.strokes);
    ascent = Math.max(ascent, p.ascent);
    descent = Math.max(descent, p.descent);
    x += p.width;
  }
  return { glyphs, rules, strokes, width: x, ascent, descent };
}

/**
 * Lays out a string in one font, advancing by each glyph's width (no kerning: labels are short).
 * @param text - Characters to set.
 * @param role - Font role.
 * @returns The run.
 */
export function textRun(text: string, role: FontRole): Box {
  const glyphs: PlacedGlyph[] = [];
  let x = 0;
  for (const ch of text) {
    const g = glyphFor(role, ch);
    if (ch !== ' ') glyphs.push({ role, char: ch, x, y: 0, size: 1 });
    x += g.adv;
  }
  return { glyphs, rules: [], strokes: [], width: x, ascent: TEXT_HEIGHT_EM, descent: TEXT_DEPTH_EM };
}

/**
 * A superscript integer (e.g. the 2 of sin²), raised and shrunk.
 * @param n - The power.
 * @returns The box.
 */
function superscriptBox(n: number): Box {
  const digits = String(n).replace('-', '−');
  return transform(textRun(digits, 'math'), 0, SUPERSCRIPT_RAISE_EM, SUPERSCRIPT_SCALE);
}

/**
 * Lays out any expression node (fractions stack, so their parts never need parentheses).
 * @param e - Expression.
 * @returns Its box.
 */
function layoutExpr(e: Expr): Box {
  switch (e.kind) {
    case 'fn': {
      const name = textRun(e.fn, 'math');
      const power = e.power === 1 ? EMPTY : superscriptBox(e.power);
      const arg = textRun(e.arg, 'mathItalic');
      return hbox([name, power, THIN_SPACE_EM, arg]);
    }
    case 'num':
      return textRun(String(e.value).replace('-', '−'), 'math');
    case 'unknown':
      return textRun('?', 'math');
    case 'mul': {
      const parts: (Box | number)[] = [];
      e.factors.forEach((f, i) => {
        if (i > 0 && !(!e.explicit && isCoefficient(e.factors[i - 1], f))) {
          parts.push(...(e.explicit ? [MEDIUM_SPACE_EM, textRun('×', 'math'), MEDIUM_SPACE_EM] : [THIN_SPACE_EM]));
        }
        parts.push(f.kind === 'sum' ? parens(layoutExpr(f)) : layoutExpr(f));
      });
      return hbox(parts);
    }
    case 'frac':
      return fraction(layoutExpr(e.num), layoutExpr(e.den));
    case 'sum': {
      const parts: (Box | number)[] = [];
      e.terms.forEach((t, i) => {
        if (i === 0) {
          if (t.sign < 0) parts.push(textRun('−', 'math'));
        } else {
          parts.push(MEDIUM_SPACE_EM, textRun(t.sign < 0 ? '−' : '+', 'math'), MEDIUM_SPACE_EM);
        }
        parts.push(layoutExpr(t.expr));
      });
      return hbox(parts);
    }
    case 'group':
      return parens(layoutExpr(e.inner));
    case 'sqrt':
      return radical(textRun(String(e.n), 'math'));
  }
}

/**
 * A radical sign drawn as strokes over its radicand, with the vinculum (top bar) spanning it.
 * @param inner - Radicand box.
 * @returns The box.
 */
function radical(inner: Box): Box {
  const top = Math.max(inner.ascent, TEXT_HEIGHT_EM) + RADICAL_GAP_EM;
  const t = RULE_THICKNESS_EM;
  const sign: PlacedStroke = {
    points: [
      [0, top * 0.42],
      [RADICAL_WIDTH_EM * 0.22, top * 0.5],
      [RADICAL_WIDTH_EM * 0.5, -TEXT_DEPTH_EM * 0.5],
      [RADICAL_WIDTH_EM, top],
    ],
    thickness: t * 1.2,
  };
  const body = transform(inner, RADICAL_WIDTH_EM + THIN_SPACE_EM * 0.4, 0);
  const width = body.width + RADICAL_WIDTH_EM + THIN_SPACE_EM * 0.8;
  return {
    glyphs: body.glyphs,
    rules: [...body.rules, { x: RADICAL_WIDTH_EM, y: top, width: width - RADICAL_WIDTH_EM, thickness: t }],
    strokes: [...body.strokes, sign],
    width,
    ascent: top + t,
    descent: Math.max(inner.descent, TEXT_DEPTH_EM * 0.5),
  };
}

/**
 * Wraps a box in parentheses.
 * @param inner - Box.
 * @returns The parenthesized box.
 */
function parens(inner: Box): Box {
  return hbox([textRun('(', 'math'), inner, textRun(')', 'math')]);
}

/**
 * Stacks numerator over denominator, centered, with a bar on the math axis.
 * @param n - Numerator box (full size; scaled here).
 * @param d - Denominator box.
 * @returns The fraction box.
 */
function fraction(n: Box, d: Box): Box {
  const ns = transform(n, 0, 0, FRACTION_SCALE);
  const ds = transform(d, 0, 0, FRACTION_SCALE);
  const inner = Math.max(ns.width, ds.width);
  const width = inner + 2 * FRACTION_OVERHANG_EM;
  const half = RULE_THICKNESS_EM / 2;
  const numShift = MATH_AXIS_EM + half + FRACTION_GAP_EM + Math.max(ns.descent, TEXT_DEPTH_EM * FRACTION_SCALE);
  const denShift = MATH_AXIS_EM - half - FRACTION_GAP_EM - Math.max(ds.ascent, TEXT_HEIGHT_EM * FRACTION_SCALE);
  const top = transform(ns, (width - ns.width) / 2, numShift);
  const bottom = transform(ds, (width - ds.width) / 2, denShift);
  return {
    glyphs: [...top.glyphs, ...bottom.glyphs],
    rules: [...top.rules, ...bottom.rules, { x: 0, y: MATH_AXIS_EM, width, thickness: RULE_THICKNESS_EM }],
    strokes: [...top.strokes, ...bottom.strokes],
    width,
    ascent: top.ascent,
    descent: bottom.descent,
  };
}

/**
 * Lays out an expression.
 * @param e - Expression.
 * @returns Its box.
 */
export function layoutExpression(e: Expr): Box {
  return layoutExpr(e);
}

/**
 * Lays out an equation lhs = rhs with thick spaces around the equals sign.
 * @param q - Equation.
 * @returns Its box.
 */
export function layoutEquation(q: Equation): Box {
  if (q.rhs === null) return layoutExpr(q.lhs);
  return hbox([layoutExpr(q.lhs), THICK_SPACE_EM, textRun('=', 'math'), THICK_SPACE_EM, layoutExpr(q.rhs)]);
}

/** Horizontal anchor for placing a box. */
export type Anchor = 'left' | 'center' | 'right';

/**
 * Offset that places a box's anchor point at the origin, vertically centered on its ink extent.
 * @param b - Box.
 * @param anchor - Horizontal anchor.
 * @returns [dx, dy] in em.
 */
export function anchorOffset(b: Box, anchor: Anchor): readonly [number, number] {
  const dx = anchor === 'left' ? 0 : anchor === 'center' ? -b.width / 2 : -b.width;
  const dy = (b.descent - b.ascent) / 2;
  return [dx, dy];
}
