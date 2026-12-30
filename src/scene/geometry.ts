// Small geometry helpers shared by scene components: node positions on the plane, orienting a cylinder between two
// points, rounded rectangles for 3D buttons, and arcs around the rim.

import { CatmullRomCurve3, Quaternion, Shape, Vector3 } from 'three/webgpu';
import { COLUMN, type NodeId } from '../domain/hexagon.ts';
import { toPlane, vectorOf, type Vec } from '../domain/lattice.ts';
import { INK, ORANGE, TEAL } from '../config/palette.ts';

/**
 * World position of a hexagon node (the plane z = 0).
 * @param n - Node.
 * @returns [x, y, 0].
 */
export function nodePosition(n: NodeId): [number, number, number] {
  const p = toPlane(vectorOf(n));
  return [p.x, p.y, 0];
}

/**
 * World position of any lattice vector on the plane.
 * @param v - Vector.
 * @returns [x, y, 0].
 */
export function latticePosition(v: Vec): [number, number, number] {
  const p = toPlane(v);
  return [p.x, p.y, 0];
}

/**
 * Display color of a node: teal for the left column, orange for the right, ink for the center.
 * @param n - Node.
 * @returns CSS color.
 */
export function nodeColor(n: NodeId): string {
  if (n === 'one') return INK;
  return COLUMN[n] === 'left' ? TEAL : ORANGE;
}

/** Placement of a unit-height Y-axis cylinder stretched between two points. */
export interface Segment {
  readonly position: [number, number, number];
  readonly quaternion: Quaternion;
  readonly length: number;
}

/** The cylinder's own axis. */
const Y_AXIS = new Vector3(0, 1, 0);

/**
 * Midpoint, rotation and length that turn a unit Y cylinder into a segment from a to b.
 * @param a - Start.
 * @param b - End.
 * @returns The placement.
 */
export function segmentBetween(a: readonly number[], b: readonly number[]): Segment {
  const va = new Vector3(a[0], a[1], a[2]);
  const vb = new Vector3(b[0], b[1], b[2]);
  const dir = vb.clone().sub(va);
  const length = dir.length();
  const quaternion = new Quaternion().setFromUnitVectors(Y_AXIS, dir.normalize());
  const mid = va.add(vb).multiplyScalar(0.5);
  return { position: [mid.x, mid.y, mid.z], quaternion, length };
}

/**
 * A rounded rectangle centered on the origin.
 * @param width - Width.
 * @param height - Height.
 * @param radius - Corner radius (clamped to half the shorter side).
 * @returns The shape.
 */
export function roundedRect(width: number, height: number, radius: number): Shape {
  const r = Math.min(radius, width / 2, height / 2);
  const x = -width / 2;
  const y = -height / 2;
  const s = new Shape();
  s.moveTo(x + r, y);
  s.lineTo(x + width - r, y);
  s.quadraticCurveTo(x + width, y, x + width, y + r);
  s.lineTo(x + width, y + height - r);
  s.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  s.lineTo(x + r, y + height);
  s.quadraticCurveTo(x, y + height, x, y + height - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/**
 * A curve hugging the outside of the rim from one angle through a signed sweep, lifted slightly off the plane.
 * @param startAngle - Start angle (radians).
 * @param sweep - Signed sweep (negative = clockwise).
 * @param radius - Distance from the center.
 * @param lift - Height above the plane at the middle of the sweep.
 * @returns A smooth curve.
 */
export function rimArc(startAngle: number, sweep: number, radius: number, lift: number): CatmullRomCurve3 {
  const pts: Vector3[] = [];
  const n = 24;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = startAngle + sweep * t;
    pts.push(new Vector3(radius * Math.cos(a), radius * Math.sin(a), lift * Math.sin(Math.PI * t)));
  }
  return new CatmullRomCurve3(pts);
}

/**
 * A curve from a to b rising to `lift` above the plane at its middle (a playground vector "hop").
 * @param a - Start point.
 * @param b - End point.
 * @param lift - Peak height.
 * @returns The curve.
 */
export function hopArc(a: readonly number[], b: readonly number[], lift: number): CatmullRomCurve3 {
  const pts: Vector3[] = [];
  const n = 20;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push(new Vector3(a[0]! + (b[0]! - a[0]!) * t, a[1]! + (b[1]! - a[1]!) * t, lift * Math.sin(Math.PI * t)));
  }
  return new CatmullRomCurve3(pts);
}
