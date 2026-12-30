// Scenarios for 3D text: glyph coverage of every string the scene draws, math layout (superscripts raised and
// smaller, fractions stacked around a bar), glyph hole handling (θ keeps its crossbar), and generated-data freshness.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CHAPTERS, narrationText } from '../../../src/story/chapters.ts';
import { FONTS, GLYPH_DATA_VERSION } from '../../../src/text/fontData.ts';
import { layoutEquation, layoutExpression, textRun } from '../../../src/text/layout.ts';
import { glyphShapes } from '../../../src/text/geometry.ts';
import { eq, fn, frac, num } from '../../../src/domain/mathAst.ts';
import { SUPERSCRIPT_SCALE } from '../../../src/config/typography.ts';
import { ShapeUtils } from 'three';

describe('GIVEN the generated glyph data', () => {
  it('WHEN every narration, tag and UI string is checked THEN the ui font has a glyph for each character', () => {
    const strings = [
      ...CHAPTERS.flatMap((c) => c.steps.map(narrationText)),
      ...CHAPTERS.map((c) => c.title.toUpperCase()),
      'Back Next Play Values Reset view Undo Clear Lesson × ÷ θ = 360° True False: at left right undefined -0.123456789',
    ];
    const missing = new Set<string>();
    for (const s of strings) for (const ch of s) if (ch.trim() && !FONTS.ui.glyphs[ch]) missing.add(ch);
    expect([...missing]).toEqual([]);
  });

  it('WHEN function names, digits and θ are checked THEN the math fonts cover them', () => {
    for (const ch of 'sincotaex0123456789=+−×÷()?') expect(FONTS.math.glyphs[ch], ch).toBeDefined();
    for (const ch of 'θx') expect(FONTS.mathItalic.glyphs[ch], ch).toBeDefined();
  });

  it('WHEN the generated file is read THEN it has the schema version the runtime expects', () => {
    const data = JSON.parse(readFileSync('src/generated/glyphs.json', 'utf8')) as { version: number };
    expect(data.version).toBe(GLYPH_DATA_VERSION);
  });
});

describe('GIVEN math layout', () => {
  it('WHEN sin² θ is laid out THEN the 2 is raised and smaller than the base', () => {
    const b = layoutExpression(fn('sin', 2));
    const two = b.glyphs.find((g) => g.char === '2')!;
    const s = b.glyphs.find((g) => g.char === 's')!;
    expect(two.y).toBeGreaterThan(s.y);
    expect(two.size).toBeCloseTo(SUPERSCRIPT_SCALE, 12);
  });

  it('WHEN a fraction is laid out THEN the numerator is above the bar, the denominator below, and the bar spans both', () => {
    const b = layoutExpression(frac(fn('sin'), fn('cos')));
    expect(b.rules).toHaveLength(1);
    const bar = b.rules[0]!;
    const sGlyph = b.glyphs.find((g) => g.char === 's')!; // first glyph of "sin" (numerator)
    const cGlyph = b.glyphs.find((g) => g.char === 'c')!; // first glyph of "cos" (denominator)
    expect(sGlyph.y).toBeGreaterThan(bar.y);
    expect(cGlyph.y).toBeLessThan(bar.y);
    expect(bar.width).toBeGreaterThanOrEqual(textRun('cos', 'math').width * 0.85);
  });

  it('WHEN an equation is laid out THEN it is wider than each side alone', () => {
    const q = eq(fn('tan'), frac(fn('sin'), fn('cos')));
    expect(layoutEquation(q).width).toBeGreaterThan(layoutExpression(q.lhs).width + layoutExpression(q.rhs!).width);
    expect(
      layoutEquation(eq(num(1), num(1)))
        .glyphs.map((g) => g.char)
        .join(''),
    ).toBe('1=1');
  });
});

describe('GIVEN glyph triangulation', () => {
  it('WHEN θ is built THEN it is one outline with two counters (its crossbar fills the middle)', () => {
    const shapes = glyphShapes(FONTS.mathItalic.glyphs['θ']!.polys);
    expect(shapes).toHaveLength(1);
    expect(shapes[0]!.holes).toHaveLength(2);
  });

  it('WHEN o is built THEN it is one outline with one hole', () => {
    const shapes = glyphShapes(FONTS.math.glyphs['o']!.polys);
    expect(shapes).toHaveLength(1);
    expect(shapes[0]!.holes).toHaveLength(1);
  });

  it('WHEN every glyph of every font is triangulated THEN the triangles cover exactly the glyph area (rel. err < 1e-6)', () => {
    const bad: string[] = [];
    for (const [role, font] of Object.entries(FONTS)) {
      for (const [ch, g] of Object.entries(font.glyphs)) {
        let poly = 0;
        let tri = 0;
        for (const s of glyphShapes(g.polys)) {
          const pts = s.getPoints();
          const holes = s.holes.map((h) => h.getPoints());
          poly += Math.abs(ShapeUtils.area(pts)) - holes.reduce((a, h) => a + Math.abs(ShapeUtils.area(h)), 0);
          const all = [...pts, ...holes.flat()];
          for (const t of ShapeUtils.triangulateShape(pts, holes))
            tri += Math.abs(ShapeUtils.area(t.map((i) => all[i]!)));
        }
        if (Math.abs(tri - poly) > 1e-6 * Math.max(1e-3, poly))
          bad.push(`${role}:${ch} poly=${poly.toFixed(5)} tri=${tri.toFixed(5)}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
