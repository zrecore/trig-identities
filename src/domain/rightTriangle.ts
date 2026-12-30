// The right-triangle picture behind the hexagon. The three downward hexagon triangles are three similar right
// triangles drawn on the unit circle at angle θ: in each, the two top hexagon corners are the legs and the bottom
// corner is the hypotenuse (sin, cos | 1;  tan, 1 | sec;  1, cot | cosec). Together they show all six functions as
// segments. This module computes that picture and which sides and vertices an identity involves (pure, tested).

import { TRIANGLES, type NodeId, type PythagoreanTriangle } from './hexagon.ts';

/** A point in the picture (unit circle radius 1, θ measured from the +x axis). */
export type Pt = readonly [number, number];

/** A side of one of the triangles: which function its length is, its role, and its endpoints. */
export interface Side {
  readonly fn: NodeId;
  readonly role: 'opposite' | 'adjacent' | 'hypotenuse';
  readonly from: Pt;
  readonly to: Pt;
}

/** One right triangle of the picture. */
export interface RightTriangle {
  /** Same id as the hexagon triangle it corresponds to. */
  readonly id: PythagoreanTriangle['id'];
  readonly vertices: readonly [Pt, Pt, Pt];
  /** Vertex with the right angle. */
  readonly right: Pt;
  /** Vertex where the angle θ sits. */
  readonly angle: Pt;
  readonly sides: readonly [Side, Side, Side];
}

/** What the picture should emphasize for the identity on screen. */
export interface TriangleFocus {
  /** Triangles to shade. */
  readonly triangles: readonly PythagoreanTriangle['id'][];
  /** Functions whose sides are highlighted (one side per function, on the shaded triangles where possible). */
  readonly fns: readonly NodeId[];
  /** Highlight the right angle (Pythagorean identities) or the angle θ (ratios, reciprocals, products). */
  readonly corner: 'right' | 'angle' | 'none';
}

/**
 * The picture at a drawing angle (must be strictly between 0 and 90°, where every segment is finite).
 * @param theta - Drawing angle in radians, 0 < θ < π/2.
 * @returns The three triangles, keyed in hexagon order.
 * @throws {Error} Outside the open first quadrant.
 */
export function rightTriangles(theta: number): readonly [RightTriangle, RightTriangle, RightTriangle] {
  if (!(theta > 0 && theta < Math.PI / 2)) throw new Error(`drawing angle must be in (0, π/2), got ${theta}`);
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const O: Pt = [0, 0];
  const P: Pt = [c, s]; // on the unit circle
  const Px: Pt = [c, 0]; // foot of sin
  const A: Pt = [1, 0]; // tangent point on the x axis
  const T: Pt = [1, s / c]; // tan up the tangent line
  const B: Pt = [0, 1]; // tangent point on the y axis
  const K: Pt = [c / s, 1]; // cot along the top tangent line
  return [
    {
      id: 'sin-cos',
      vertices: [O, Px, P],
      right: Px,
      angle: O,
      sides: [
        { fn: 'sin', role: 'opposite', from: Px, to: P },
        { fn: 'cos', role: 'adjacent', from: O, to: Px },
        { fn: 'one', role: 'hypotenuse', from: O, to: P },
      ],
    },
    {
      id: 'tan-one',
      vertices: [O, A, T],
      right: A,
      angle: O,
      sides: [
        { fn: 'tan', role: 'opposite', from: A, to: T },
        { fn: 'one', role: 'adjacent', from: O, to: A },
        { fn: 'sec', role: 'hypotenuse', from: O, to: T },
      ],
    },
    {
      id: 'one-cot',
      vertices: [O, B, K],
      right: B,
      angle: K,
      sides: [
        { fn: 'one', role: 'opposite', from: O, to: B },
        { fn: 'cot', role: 'adjacent', from: B, to: K },
        { fn: 'cosec', role: 'hypotenuse', from: O, to: K },
      ],
    },
  ];
}

/** Drawing-angle limits: near 0° or 90° tan/cot/sec/cosec run off the inset, so the shape is drawn within these. */
export const DRAW_MIN = (25 * Math.PI) / 180;
export const DRAW_MAX = (65 * Math.PI) / 180;

/**
 * The angle the inset draws for a real θ: its reference angle (angle to the x axis, 0–90°), clamped to the range
 * where every segment fits.
 * @param theta - Any angle in radians.
 * @returns Drawing angle in [DRAW_MIN, DRAW_MAX].
 */
export function drawingAngle(theta: number): number {
  const t = ((theta % Math.PI) + Math.PI) % Math.PI;
  const ref = t > Math.PI / 2 ? Math.PI - t : t;
  return Math.min(DRAW_MAX, Math.max(DRAW_MIN, ref));
}

/**
 * Chooses what to emphasize for the identity on screen, from the nodes it involves and any shaded hexagon triangles.
 * Shaded hexagon triangles map one-to-one onto right triangles (Pythagorean focus). Otherwise the triangles whose
 * sides carry the most involved functions are shaded, preferring the sin–cos triangle on ties.
 * @param nodes - Hexagon nodes the identity involves.
 * @param shaded - Hexagon triangles shaded on screen.
 * @returns The focus.
 */
export function triangleFocus(nodes: readonly NodeId[], shaded: readonly PythagoreanTriangle['id'][]): TriangleFocus {
  if (shaded.length > 0) {
    const fns = TRIANGLES.filter((t) => shaded.includes(t.id)).flatMap((t) => [t.top[0], t.top[1], t.bottom]);
    return { triangles: [...shaded], fns: [...new Set(fns)], corner: 'right' };
  }
  const wanted = [...new Set(nodes)];
  if (wanted.length === 0) return { triangles: [], fns: [], corner: 'none' };
  const tris = rightTriangles(Math.PI / 4);
  const covers = (id: PythagoreanTriangle['id']) => tris.find((t) => t.id === id)!.sides.map((s) => s.fn);
  // Greedy cover: keep adding the triangle that covers the most still-uncovered functions.
  const chosen: PythagoreanTriangle['id'][] = [];
  let left: NodeId[] = wanted.filter((n) => n !== 'one');
  while (left.length > 0) {
    let best: PythagoreanTriangle['id'] | null = null;
    let bestCount = 0;
    for (const t of tris) {
      const n = covers(t.id).filter((f) => left.includes(f)).length;
      if (n > bestCount) {
        best = t.id;
        bestCount = n;
      }
    }
    if (best === null) break;
    chosen.push(best);
    const got = covers(best);
    left = left.filter((f) => !got.includes(f));
  }
  if (chosen.length === 0) chosen.push('sin-cos');
  return { triangles: chosen, fns: wanted, corner: 'angle' };
}

/**
 * Plain-language description of the focus for the DOM mirror, e.g. "sin is the opposite side, cos the adjacent
 * side and 1 the hypotenuse of the sin–cos triangle."
 * @param focus - The focus.
 * @returns A sentence, or an empty string when nothing is emphasized.
 */
export function describeFocus(focus: TriangleFocus): string {
  if (focus.triangles.length === 0) return '';
  const tris = rightTriangles(Math.PI / 4);
  const name = (n: NodeId) => (n === 'one' ? '1' : n);
  const parts = focus.triangles.map((id) => {
    const t = tris.find((x) => x.id === id)!;
    const roles = t.sides.map(
      (s) => `${name(s.fn)} ${s.role === 'hypotenuse' ? 'the hypotenuse' : `the ${s.role} side`}`,
    );
    return `In the ${t.sides.map((s) => name(s.fn)).join('–')} triangle: ${roles.join(', ')}.`;
  });
  const corner =
    focus.corner === 'right'
      ? ' The right angle makes it Pythagoras.'
      : focus.corner === 'angle'
        ? ' Ratios are read from the angle θ.'
        : '';
  return parts.join(' ') + corner;
}
