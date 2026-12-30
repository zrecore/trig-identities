// Build step: extracts glyph outlines and metrics from the bundled OFL fonts into src/generated/glyphs.json, so the
// app can draw 3D text as plain geometry (works on WebGPU, crisp at every zoom) without shipping fonts or a font
// parser to the browser. Each outline is flattened and resolved with the font's nonzero fill rule into simple
// polygons (outer ring + holes): fonts may overlap contours (Inter's v, w, V do), which a triangulator cannot
// handle but a font rasterizer fills correctly. Run with `npm run glyphs`; the output is committed.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as fontkit from 'fontkit';
import { Clipper, Clipper64, ClipType, FillRule, Path64, Paths64, Point64 } from 'clipper2-js';
import { GLYPH_CURVE_SEGMENTS } from '../src/config/typography.ts';

/** Repository root, from this script's location. */
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Output file consumed by src/text/fontData.ts. */
const OUT = join(ROOT, 'src/generated/glyphs.json');

/** Output schema version (bump when the glyph format changes; src/text/fontData.ts checks it). */
const VERSION = 2;

/** Printable ASCII, the characters every UI and math string draws from. */
const ASCII = Array.from({ length: 0x7e - 0x20 + 1 }, (_, i) => String.fromCharCode(0x20 + i)).join('');

/** Extra characters used by equations, captions and labels. */
const EXTRA = '×÷−·θ’“”–—…•°²³';

/** One source font: a role name the layout code uses, the file(s) to read, and which characters to take. */
interface FontSource {
  /** Role in the layout (math upright, math italic, UI text, mono tag). */
  readonly role: 'math' | 'mathItalic' | 'ui' | 'mono';
  /** Font files, tried in order for each character (a subset may lack a glyph another has). */
  readonly files: readonly string[];
  /** Characters to extract. */
  readonly chars: string;
}

/** Fonts and the characters each role needs. All are SIL OFL 1.1 (see CREDITS.md). */
const SOURCES: readonly FontSource[] = [
  {
    role: 'math',
    files: [
      'node_modules/@fontsource/stix-two-text/files/stix-two-text-latin-400-normal.woff2',
      'node_modules/@fontsource/stix-two-text/files/stix-two-text-greek-400-normal.woff2',
    ],
    chars: ASCII + '×÷−·°',
  },
  {
    role: 'mathItalic',
    files: [
      'node_modules/@fontsource/stix-two-text/files/stix-two-text-latin-400-italic.woff2',
      'node_modules/@fontsource/stix-two-text/files/stix-two-text-greek-400-italic.woff2',
    ],
    chars: 'θxyabcdefghijklmnopqrstuvwz',
  },
  {
    role: 'ui',
    files: [
      'node_modules/@fontsource/inter/files/inter-latin-500-normal.woff2',
      'node_modules/@fontsource/inter/files/inter-greek-500-normal.woff2',
    ],
    chars: ASCII + EXTRA,
  },
  {
    role: 'mono',
    files: ['node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'],
    chars: ASCII + '•',
  },
];

/** Integer scale for clipping (Clipper works on integers): 1e5 units per em, far below a pixel at any size. */
const CLIP_SCALE = 100_000;

/** Coordinates are rounded to this many decimals of an em in the output. */
const DECIMALS = 4;

/**
 * Rounds a number to the output precision.
 * @param n - Value in em.
 * @returns Rounded value.
 */
function r(n: number): number {
  const f = 10 ** DECIMALS;
  return Math.round(n * f) / f;
}

/** A fontkit path command (fontkit ships no types). */
interface FkPathCommand {
  command: 'moveTo' | 'lineTo' | 'quadraticCurveTo' | 'bezierCurveTo' | 'closePath';
  args: number[];
}
/** A fontkit glyph (the fields used here). */
interface FkGlyph {
  advanceWidth: number;
  path: { commands: FkPathCommand[] };
}
/** A fontkit font (the fields used here). */
interface FkFont {
  unitsPerEm: number;
  ascent: number;
  descent: number;
  capHeight: number;
  xHeight: number;
  hasGlyphForCodePoint(cp: number): boolean;
  glyphForCodePoint(cp: number): FkGlyph;
}

/**
 * Flattens a glyph's outline into closed contours of points (em units), subdividing curves.
 * @param g - Glyph.
 * @param upm - Units per em.
 * @returns Contours.
 */
function flatten(g: FkGlyph, upm: number): [number, number][][] {
  const contours: [number, number][][] = [];
  let cur: [number, number][] = [];
  let px = 0;
  let py = 0;
  const n = GLYPH_CURVE_SEGMENTS;
  for (const c of g.path.commands) {
    const a = c.args.map((v) => v / upm);
    switch (c.command) {
      case 'moveTo':
        if (cur.length > 2) contours.push(cur);
        cur = [[a[0]!, a[1]!]];
        [px, py] = [a[0]!, a[1]!];
        break;
      case 'lineTo':
        cur.push([a[0]!, a[1]!]);
        [px, py] = [a[0]!, a[1]!];
        break;
      case 'quadraticCurveTo':
        for (let i = 1; i <= n; i++) {
          const t = i / n;
          const u = 1 - t;
          cur.push([u * u * px + 2 * u * t * a[0]! + t * t * a[2]!, u * u * py + 2 * u * t * a[1]! + t * t * a[3]!]);
        }
        [px, py] = [a[2]!, a[3]!];
        break;
      case 'bezierCurveTo':
        for (let i = 1; i <= n; i++) {
          const t = i / n;
          const u = 1 - t;
          cur.push([
            u * u * u * px + 3 * u * u * t * a[0]! + 3 * u * t * t * a[2]! + t * t * t * a[4]!,
            u * u * u * py + 3 * u * u * t * a[1]! + 3 * u * t * t * a[3]! + t * t * t * a[5]!,
          ]);
        }
        [px, py] = [a[4]!, a[5]!];
        break;
      case 'closePath':
        break;
    }
  }
  if (cur.length > 2) contours.push(cur);
  return contours;
}

/**
 * Converts a clipper path to a flat [x0, y0, x1, y1, ...] list in em.
 * @param p - Clipper path.
 * @returns Flat coordinates.
 */
function flat(p: Path64): number[] {
  const out: number[] = [];
  for (const pt of p) out.push(r(pt.x / CLIP_SCALE), r(pt.y / CLIP_SCALE));
  return out;
}

/**
 * Cleans a ring for triangulation: drops consecutive duplicate points (Clipper emits some, and they break earcut's
 * hole bridging) and the closing duplicate, and orients it: outlines counter-clockwise, holes clockwise (y up).
 * @param p - Ring.
 * @param hole - Whether the ring is a hole.
 * @returns A new, cleaned ring.
 */
function clean(p: Path64, hole: boolean): Path64 {
  const out = new Path64();
  for (const pt of p) {
    const last = out[out.length - 1];
    if (!last || last.x !== pt.x || last.y !== pt.y) out.push(new Point64(pt.x, pt.y));
  }
  const first = out[0];
  const end = out[out.length - 1];
  if (first && end && out.length > 1 && first.x === end.x && first.y === end.y) out.pop();
  const ccw = Clipper.area(out) > 0 === Clipper.area(rect()) > 0;
  if (ccw === hole) out.reverse();
  return out;
}

/**
 * A counter-clockwise unit square in y-up coordinates, used to read clipper's area sign convention.
 * @returns The square.
 */
function rect(): Path64 {
  const p = new Path64();
  for (const [x, y] of [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ] as const)
    p.push(new Point64(x, y));
  return p;
}

/**
 * Even-odd ray cast: whether a point lies strictly inside a ring. (clipper2-js 1.2.4's pointInPolygon returns an
 * enum that does not match its exported PipResult, so it is not used.)
 * @param pt - Point.
 * @param ring - Closed ring.
 * @returns True when inside.
 */
function inside(pt: Point64, ring: Path64): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]!;
    const b = ring[j]!;
    if (a.y > pt.y !== b.y > pt.y && pt.x < ((b.x - a.x) * (pt.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

/**
 * Groups clipper output rings into polygons by nesting depth, independent of orientation conventions: a ring inside
 * an even number of other rings is an outline, an odd number makes it a hole, and each hole joins the smallest
 * ring that contains it. (clipper2-js's poly-tree output is empty in this version, so the grouping is done here;
 * after a nonzero union the rings are simple and never cross, so testing one vertex decides containment.)
 * @param rings - Union result.
 * @returns Polygons as [outer, ...holes] flat coordinate lists.
 */
function group(rings: Paths64): number[][][] {
  const info = rings.map((p) => ({ p, area: Math.abs(Clipper.area(p)) }));
  const containers = info.map((ring) =>
    info.filter((other) => other !== ring && other.area > ring.area && inside(ring.p[0] as Point64, other.p)),
  );
  const outers = new Map<(typeof info)[number], Path64[]>();
  info.forEach((ring, i) => {
    if (containers[i]!.length % 2 === 0) outers.set(ring, []);
  });
  info.forEach((ring, i) => {
    const around = containers[i]!;
    if (around.length % 2 === 0) return;
    const parent = around.reduce((a, b) => (b.area < a.area ? b : a));
    const holes = outers.get(parent);
    if (!holes) throw new Error('a glyph hole has no enclosing outline');
    holes.push(ring.p);
  });
  return [...outers.entries()].map(([o, holes]) => [
    flat(clean(o.p, false)),
    ...holes.map((h) => flat(clean(h, true))),
  ]);
}

/** A glyph in the output: advance width and simple polygons (outer ring then holes), in em. */
interface GlyphOut {
  readonly adv: number;
  readonly polys: readonly (readonly (readonly number[])[])[];
}

/**
 * Resolves a glyph's contours with the nonzero fill rule into simple polygons.
 * @param g - Glyph.
 * @param upm - Units per em.
 * @returns The glyph.
 */
function convert(g: FkGlyph, upm: number): GlyphOut {
  const contours = flatten(g, upm);
  const polys: number[][][] = [];
  if (contours.length > 0) {
    const clipper = new Clipper64();
    const paths = contours.map((c) => {
      const p = new Path64();
      for (const [x, y] of c) p.push(new Point64(Math.round(x * CLIP_SCALE), Math.round(y * CLIP_SCALE)));
      return p;
    });
    const subject = new Paths64();
    subject.push(...paths);
    clipper.addSubjectPaths(subject);
    const out = new Paths64();
    clipper.execute(ClipType.Union, FillRule.NonZero, out);
    polys.push(...group(out));
  }
  return { adv: r(g.advanceWidth / upm), polys };
}

/** Output for one font role. */
interface FontOut {
  readonly ascent: number;
  readonly descent: number;
  readonly capHeight: number;
  readonly xHeight: number;
  readonly glyphs: Record<string, GlyphOut>;
}

const fonts: Record<string, FontOut> = {};
for (const src of SOURCES) {
  const loaded = src.files.map((f) => fontkit.create(readFileSync(join(ROOT, f))) as unknown as FkFont);
  const primary = loaded[0]!;
  const upm = primary.unitsPerEm;
  const glyphs: Record<string, GlyphOut> = {};
  for (const ch of src.chars) {
    const cp = ch.codePointAt(0)!;
    const font = loaded.find((f) => f.hasGlyphForCodePoint(cp));
    if (!font) throw new Error(`${src.role}: no font has a glyph for '${ch}' (U+${cp.toString(16)})`);
    glyphs[ch] = convert(font.glyphForCodePoint(cp), font.unitsPerEm);
  }
  fonts[src.role] = {
    ascent: r(primary.ascent / upm),
    descent: r(primary.descent / upm),
    capHeight: r(primary.capHeight / upm),
    xHeight: r(primary.xHeight / upm),
    glyphs,
  };
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify({ version: VERSION, fonts }) + '\n');
console.log(
  `wrote ${OUT}: ${Object.entries(fonts)
    .map(([k, v]) => `${k}=${Object.keys(v.glyphs).length}`)
    .join(' ')}`,
);
