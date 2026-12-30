// Typed access to the generated glyph data (src/generated/glyphs.json, built by scripts/build-glyphs.ts).

import data from '../generated/glyphs.json';

/** The font roles available to layout. */
export type FontRole = 'math' | 'mathItalic' | 'ui' | 'mono';

/** One glyph: advance width and simple polygons (outer ring then holes, flat x/y lists), in em units. */
export interface GlyphData {
  readonly adv: number;
  readonly polys: readonly (readonly (readonly number[])[])[];
}

/** Metrics and glyphs of one font role. */
export interface FontData {
  readonly ascent: number;
  readonly descent: number;
  readonly capHeight: number;
  readonly xHeight: number;
  readonly glyphs: Readonly<Record<string, GlyphData>>;
}

/** Glyph data schema version this code reads (scripts/build-glyphs.ts writes it). */
export const GLYPH_DATA_VERSION = 2;

const parsed = data as unknown as { version: number; fonts: Record<FontRole, FontData> };
if (parsed.version !== GLYPH_DATA_VERSION)
  throw new Error(`glyph data version ${parsed.version}, expected ${GLYPH_DATA_VERSION}: run npm run glyphs`);

/** All font roles. */
export const FONTS = parsed.fonts;

/**
 * Glyph for a character, falling back to '?' when the font lacks it (so unexpected input degrades visibly, never
 * crashes the scene).
 * @param role - Font role.
 * @param ch - One character.
 * @returns The glyph.
 * @throws {Error} If even the fallback glyph is missing (the generated data is broken).
 */
export function glyphFor(role: FontRole, ch: string): GlyphData {
  const font = FONTS[role];
  const g = font.glyphs[ch] ?? font.glyphs['?'];
  if (!g) throw new Error(`font ${role} has no glyph for '${ch}' and no '?' fallback`);
  return g;
}
