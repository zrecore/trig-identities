// The magic hexagon's topology: which trig function sits on which corner, in what ring order, and which corners
// are opposite, adjacent or form a Pythagorean triangle. Everything else (identities, the 3D scene, the playground
// engine) reads these facts from here, so the layout is defined exactly once.

/** The six trig functions on the hexagon's corners. */
export type CornerId = 'sin' | 'cos' | 'cot' | 'cosec' | 'sec' | 'tan';

/** A hexagon node: one of the six corners, or the center, which stands for the constant 1. */
export type NodeId = CornerId | 'one';

/** Which column of the hexagon a corner sits in. The video colors the left column teal and the right one orange. */
export type Column = 'left' | 'right';

/**
 * The corners in clockwise ring order starting at the top-left: sin, cos (top), cot (right), cosec, sec (bottom),
 * tan (left). This is the layout the source video draws.
 */
export const RING: readonly CornerId[] = ['sin', 'cos', 'cot', 'cosec', 'sec', 'tan'];

/** The column each corner belongs to: sin, tan, sec on the left; cos, cot, cosec on the right. */
export const COLUMN: Readonly<Record<CornerId, Column>> = {
  sin: 'left',
  tan: 'left',
  sec: 'left',
  cos: 'right',
  cot: 'right',
  cosec: 'right',
};

/** A ring traversal direction: clockwise follows RING order, counter-clockwise reverses it. */
export type Direction = 'cw' | 'ccw';

/** Number of corners on the ring (derived, never written as a literal elsewhere). */
export const RING_SIZE = RING.length;

/**
 * Position of `corner` in RING (0 to RING_SIZE - 1).
 * @param corner - A corner id.
 * @returns Its ring index.
 * @throws {Error} If the id is not on the ring (only possible through an unchecked cast).
 */
export function ringIndex(corner: CornerId): number {
  const i = RING.indexOf(corner);
  if (i < 0) throw new Error(`not a hexagon corner: ${corner}`);
  return i;
}

/**
 * The corner at ring index `i`, wrapping around in either direction.
 * @param i - Any integer index.
 * @returns The corner at that index modulo the ring size.
 */
export function cornerAtIndex(i: number): CornerId {
  const wrapped = ((i % RING_SIZE) + RING_SIZE) % RING_SIZE;
  const corner = RING[wrapped];
  if (corner === undefined) throw new Error(`ring index out of range: ${i}`);
  return corner;
}

/**
 * The next corner from `corner` going in `direction`.
 * @param corner - Starting corner.
 * @param direction - 'cw' (ring order) or 'ccw'.
 * @returns The adjacent corner in that direction.
 */
export function step(corner: CornerId, direction: Direction): CornerId {
  return cornerAtIndex(ringIndex(corner) + (direction === 'cw' ? 1 : -1));
}

/**
 * The corner diametrically opposite `corner` (sin↔cosec, cos↔sec, tan↔cot).
 * @param corner - A corner.
 * @returns The opposite corner, half the ring away.
 */
export function opposite(corner: CornerId): CornerId {
  return cornerAtIndex(ringIndex(corner) + RING_SIZE / 2);
}

/**
 * The two corners adjacent to `corner`, counter-clockwise neighbour first.
 * @param corner - A corner.
 * @returns [ccw neighbour, cw neighbour].
 */
export function neighbours(corner: CornerId): readonly [CornerId, CornerId] {
  return [step(corner, 'ccw'), step(corner, 'cw')];
}

/**
 * Shortest number of ring steps between two corners (0 for the same corner, up to half the ring for opposites).
 * @param a - First corner.
 * @param b - Second corner.
 * @returns Ring distance in steps.
 */
export function ringDistance(a: CornerId, b: CornerId): number {
  const d = Math.abs(ringIndex(a) - ringIndex(b));
  return Math.min(d, RING_SIZE - d);
}

/** A downward-pointing triangle of the hexagon: the two top nodes squared add up to the bottom node squared. */
export interface PythagoreanTriangle {
  /** Stable id used by the store, the scene and tests. */
  readonly id: 'sin-cos' | 'tan-one' | 'one-cot';
  /** The two top nodes (left, right). */
  readonly top: readonly [NodeId, NodeId];
  /** The bottom node. */
  readonly bottom: NodeId;
}

/**
 * The three shaded triangles of chapter 04: sin² + cos² = 1, tan² + 1 = sec², 1 + cot² = cosec².
 */
export const TRIANGLES: readonly PythagoreanTriangle[] = [
  { id: 'sin-cos', top: ['sin', 'cos'], bottom: 'one' },
  { id: 'tan-one', top: ['tan', 'one'], bottom: 'sec' },
  { id: 'one-cot', top: ['one', 'cot'], bottom: 'cosec' },
];

/**
 * Type guard: whether a string names a hexagon corner.
 * @param value - Any string.
 * @returns True when it is one of the six corner ids.
 */
export function isCorner(value: string): value is CornerId {
  return (RING as readonly string[]).includes(value);
}
