// Colors for the scene and its DOM counterpart. Inspired by the source video's scheme (teal left column, orange
// right column, purple accent on a deep navy ground) but our own values, each checked for WCAG contrast against the
// background by tests/unit/config/config.test.ts.

/** Scene background (also the page background so the canvas edge is invisible). */
export const BACKGROUND = '#0b0f1a';

/** Default text and line color. */
export const INK = '#e6e9f2';

/** Left column (sin, tan, sec). */
export const TEAL = '#4fd1b5';

/** Right column (cos, cot, cosec). */
export const ORANGE = '#f2a65a';

/** Accent for active edges, arcs, emphasis words and focus rings. */
export const PURPLE = '#b49cff';

/** Error/verdict "false" and the "not in the formula booklet" callout. */
export const RED = '#ff7a8a';

/** Verdict "true". */
export const GREEN = '#7ee2a0';

/** Opacity of dimmed (inactive) labels: the lowest value that keeps every label color at ≥ 3:1 on the background. */
export const DIM_OPACITY = 0.5;

/** Opacity of inactive edges and ghost lattice points (non-text graphics, WCAG 1.4.11 asks 3:1 only for essential ones). */
export const FAINT_OPACITY = 0.28;

/** Minimum contrast for normal-size text (WCAG 2.2 AA 1.4.3). */
export const MIN_TEXT_CONTRAST = 4.5;

/** Minimum contrast for large text and essential graphics (WCAG 2.2 AA 1.4.3 / 1.4.11). */
export const MIN_LARGE_CONTRAST = 3;
