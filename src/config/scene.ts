// Geometry and camera policy for the 3D scene, in world units where the hexagon's circumradius is 1.

/** Distance of corner labels from the center, as a multiple of the circumradius (labels sit just outside corners). */
export const LABEL_RADIUS = 1.32;

/** Radius of the clear disc around the center "1": spokes stop at its edge so the 1 stays legible. */
export const CENTER_DISC_RADIUS = 0.17;

/** Node sphere radius. */
export const NODE_RADIUS = 0.045;

/** Edge (rim, spoke) tube radius. */
export const EDGE_RADIUS = 0.009;

/** Highlighted edge tube radius. */
export const EDGE_RADIUS_ACTIVE = 0.018;

/** How far an active Pythagorean triangle extrudes toward the viewer. */
export const PRISM_DEPTH = 0.22;

/** Vertical position of the equation stack's first line (below the hexagon). */
export const EQUATION_TOP_Y = -1.75;

/** In the playground the outer lattice ring reaches y ≈ −1.73, so equations start below it. */
export const EQUATION_TOP_Y_PLAYGROUND = -2.2;

/** Line spacing of the equation stack. */
export const EQUATION_LINE_GAP = 0.34;

/** Most equations shown at once (older ones scroll off; the DOM mirror keeps the full list). */
export const EQUATION_STACK_MAX = 3;

/** Height above the hexagon of the chapter tag. */
export const TAG_Y = 1.95;

/** Gap between the last equation line and the caption (world units). */
export const CAPTION_GAP = 0.3;

/** Vertical position of the narration caption (it moves lower when more equation lines are shown). */
export const CAPTION_Y = -3.15;

/** Caption wrap width in em (≈ 45 characters, the readable line length in PLAN.md §6). */
export const CAPTION_WRAP_EM = 26;

/** Peak height of a playground vector arc above the plane. */
export const ARC_LIFT = 0.45;

/** Lattice rings drawn as ghost points in the playground. */
export const LATTICE_RINGS = 2;

/** Value-mode column height per unit of function value, and the clamp for poles and big values. */
export const VALUE_COLUMN_SCALE = 0.35;
export const VALUE_COLUMN_MAX = 1.2;

/** Camera field of view (degrees) and orbit limits. */
export const CAMERA_FOV = 40;
export const MIN_DISTANCE = 2.5;
export const MAX_DISTANCE = 18;
/** Polar angle limits (radians from straight up) so the camera never flips under the plane. */
export const MIN_POLAR = 0.15;
export const MAX_POLAR = Math.PI - 0.15;

/** Radius of the content the camera must fit (hexagon, labels, tag, equations, caption), in world units. */
export const CONTENT_HALF_HEIGHT = 2.85;
export const CONTENT_HALF_WIDTH = 2.0;
/** Fraction of the viewport height the content may fill (the HUD rows take the top and bottom). */
export const FIT_MARGIN = 0.78;
/** Fraction of the viewport width the content may fill (no HUD at the sides, so tighter). */
export const FIT_MARGIN_WIDTH = 0.94;
/** Vertical center of the content. */
export const CONTENT_CENTER_Y = -0.75;

/** Camera tween duration between authored poses (ms); reduced motion cuts instead. */
export const CAMERA_TWEEN_MS = 900;
/** Keyboard orbit step (radians) and zoom factor per key press. */
export const KEY_ORBIT_STEP = 0.12;
export const KEY_ZOOM_FACTOR = 1.12;
export const KEY_PAN_STEP = 0.15;

/** Lesson loop: each step's graphics animate for the active share of the period, then hold still (no redraws). */
export const LOOP_MS = 3600;
export const LOOP_ACTIVE_SHARE = 0.65;

/** Camera clip planes (world units): near enough for the HUD plane at 1 unit, far enough for maximum zoom-out. */
export const CAMERA_NEAR = 0.05;
export const CAMERA_FAR = 100;

/** Lighting for the lit meshes (prisms, columns, tiles): soft ambient plus one key light above and to the right. */
export const AMBIENT_INTENSITY = 0.7;
export const KEY_LIGHT_INTENSITY = 1.6;
export const KEY_LIGHT_POSITION: [number, number, number] = [2, 3, 5];

/** The ² badge on the corners of a filled Pythagorean triangle: radius, distance from the node, lift off the plane. */
export const BADGE_RADIUS = 0.075;
export const BADGE_OFFSET = 0.16;
export const BADGE_LIFT = 0.03;

/** Pythagorean tiles in the playground: right of the hexagon, below the cot label so the two never overlap. */
export const TILES_X = 1.95;
export const TILES_BASE_Y = -1.6;

/** Where a sum's constant-term sign sits: outside the clear disc around the center's 1, upper left. */
export const CENTER_SIGN_POSITION: [number, number, number] = [-CENTER_DISC_RADIUS * 1.5, CENTER_DISC_RADIUS, 0.05];
