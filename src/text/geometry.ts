// Turns laid-out text into one merged three.js geometry: each glyph outline is triangulated once (cached per font
// and character), then copies are scaled and moved into place and merged with the fraction bars. Plain geometry
// renders identically on WebGPU at any zoom, with one draw call per text block.

import { BufferGeometry, Path, PlaneGeometry, Shape, ShapeGeometry, Vector2 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { glyphFor, type FontRole, type GlyphData } from './fontData.ts';
import type { Box } from './layout.ts';

/** Triangulated glyphs, keyed "role:char". Glyph geometry never changes, so the cache lives for the page. */
const glyphCache = new Map<string, BufferGeometry | null>();

/**
 * Shapes for one glyph from its prebuilt simple polygons (outer ring then holes).
 * @param polys - Polygons as flat coordinate lists.
 * @returns Shapes ready for triangulation.
 */
export function glyphShapes(polys: GlyphData['polys']): Shape[] {
  const toPoints = (flat: readonly number[]) => {
    const pts: Vector2[] = [];
    for (let i = 0; i + 1 < flat.length; i += 2) pts.push(new Vector2(flat[i], flat[i + 1]));
    return pts;
  };
  return polys.map(([outer, ...holes]) => {
    const shape = new Shape(toPoints(outer ?? []));
    shape.holes.push(...holes.map((h) => new Path(toPoints(h))));
    return shape;
  });
}

/**
 * Triangulated geometry for one glyph at size 1 em (cached). Whitespace returns null.
 * @param role - Font role.
 * @param char - Character.
 * @returns The geometry, or null when the glyph has no ink.
 */
export function glyphGeometry(role: FontRole, char: string): BufferGeometry | null {
  const key = `${role}:${char}`;
  const cached = glyphCache.get(key);
  if (cached !== undefined) return cached;
  const g = glyphFor(role, char);
  const geometry = g.polys.length > 0 ? new ShapeGeometry(glyphShapes(g.polys)) : null;
  glyphCache.set(key, geometry);
  return geometry;
}

/**
 * Merges a laid-out box into one geometry at the given font size, offset by (dx, dy) em before scaling.
 * @param box - The layout.
 * @param size - World units per em.
 * @param dx - Horizontal offset in em (e.g. from anchorOffset).
 * @param dy - Vertical offset in em.
 * @returns A new geometry the caller owns (dispose it when done), or null for an empty box.
 */
export function boxGeometry(box: Box, size: number, dx = 0, dy = 0): BufferGeometry | null {
  const parts: BufferGeometry[] = [];
  for (const g of box.glyphs) {
    const base = glyphGeometry(g.role, g.char);
    if (!base) continue;
    const copy = base.clone();
    copy.scale(g.size * size, g.size * size, 1);
    copy.translate((g.x + dx) * size, (g.y + dy) * size, 0);
    parts.push(copy);
  }
  for (const r of box.rules) {
    const bar = new PlaneGeometry(r.width * size, r.thickness * size);
    bar.translate((r.x + r.width / 2 + dx) * size, (r.y + dy) * size, 0);
    // ShapeGeometry has no uv2/normal differences that matter for a flat unlit material; drop uv to match glyphs.
    parts.push(bar);
  }
  for (const k of box.strokes) {
    for (let i = 0; i + 1 < k.points.length; i++) {
      const [x0, y0] = k.points[i]!;
      const [x1, y1] = k.points[i + 1]!;
      const len = Math.hypot(x1 - x0, y1 - y0);
      // Extend each segment by the thickness so joints between segments close up.
      const seg = new PlaneGeometry((len + k.thickness) * size, k.thickness * size);
      seg.rotateZ(Math.atan2(y1 - y0, x1 - x0));
      seg.translate(((x0 + x1) / 2 + dx) * size, ((y0 + y1) / 2 + dy) * size, 0);
      parts.push(seg);
    }
  }
  if (parts.length === 0) return null;
  const normalized = parts.map((p) => {
    const q = p.index ? p.toNonIndexed() : p;
    for (const name of Object.keys(q.attributes)) if (name !== 'position' && name !== 'normal') q.deleteAttribute(name);
    return q;
  });
  const merged = mergeGeometries(normalized, false);
  for (const p of parts) p.dispose();
  for (const p of normalized) p.dispose();
  merged.computeBoundingBox();
  return merged;
}
