// Typography for 3D text and math, in em units (1 em = the font size). Values follow TeX's math spacing conventions
// (thin 3/18, medium 4/18, thick 5/18 em) so equations read like printed maths, as in the source video.

/** Thin space: between a function name and its argument (TeX \,). */
export const THIN_SPACE_EM = 3 / 18;
/** Medium space: around binary operators × ÷ + − (TeX \:). */
export const MEDIUM_SPACE_EM = 4 / 18;
/** Thick space: around relations such as = (TeX \;). */
export const THICK_SPACE_EM = 5 / 18;

/** Superscript size relative to its base (TeX's script style is 0.7). */
export const SUPERSCRIPT_SCALE = 0.7;
/** Superscript baseline raise above the base baseline, in em of the base. */
export const SUPERSCRIPT_RAISE_EM = 0.42;

/** Fraction numerator/denominator size relative to the surrounding text (display fractions stay large, as in the video). */
export const FRACTION_SCALE = 0.85;
/** Height of the math axis (where fraction bars sit) above the baseline, in em; about half the x-height plus a little. */
export const MATH_AXIS_EM = 0.25;
/** Fraction bar thickness in em. */
export const RULE_THICKNESS_EM = 0.045;
/** Clearance between the fraction bar and the numerator/denominator, in em. */
export const FRACTION_GAP_EM = 0.12;
/** Extra bar length past the wider of numerator/denominator, each side, in em. */
export const FRACTION_OVERHANG_EM = 0.08;

/** Width of the radical sign and its clearance above the radicand (em). */
export const RADICAL_WIDTH_EM = 0.5;
export const RADICAL_GAP_EM = 0.08;

/** Approximate ink height of lowercase-plus-ascender text, used for stacking fractions (em). */
export const TEXT_HEIGHT_EM = 0.72;
/** Approximate ink depth below baseline for stacking (em). */
export const TEXT_DEPTH_EM = 0.22;

/** Smallest on-screen text size (CSS px) for any scene text at the authored framing (legibility floor). */
export const MIN_TEXT_PX = 12;
/** Largest factor scene text may grow by on small screens to stay above the floor (layout still has to fit). */
export const MAX_TEXT_SCALE = 1.8;
/** Caption wrap width in world units (about 45 characters at desktop size; text that grows wraps sooner). */
export const CAPTION_WRAP_WORLD = 3.4;

/** Curve subdivisions per glyph segment when triangulating outlines (smooth at the largest on-screen size). */
export const GLYPH_CURVE_SEGMENTS = 6;

/**
 * World-unit font sizes for the scene (the hexagon's circumradius is 1). The type scale is ~1.25 between steps.
 */
export const WORLD_FONT_SIZE = {
  /** Corner labels (sin, cos, ...): the largest text, as in the video. */
  cornerLabel: 0.24,
  /** The center "1". */
  centerLabel: 0.22,
  /** Equations under the hexagon. */
  equation: 0.18,
  /** Narration caption. */
  caption: 0.13,
  /** Chapter tag ("• 02 / QUOTIENTS"). */
  tag: 0.12,
  /** Values on nodes in value mode and the playground. */
  value: 0.12,
} as const;
