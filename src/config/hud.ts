// Layout of the 3D controls (HUD), in CSS pixels so touch targets and text keep their size at any viewport; the HUD
// converts pixels to world units on its plane in front of the camera.

/** Distance of the HUD plane in front of the camera (world units; inside the near/far range, in front of content). */
export const HUD_DEPTH = 1;

/** Control height (WCAG 2.2 target size; 44 px is the AAA/platform convention we adopt for every control). */
export const CONTROL_HEIGHT_PX = 44;

/** Gap between controls and from the canvas edge (8 px grid). */
export const CONTROL_GAP_PX = 8;
export const EDGE_MARGIN_PX = 16;

/** Label size and horizontal padding inside a control. */
export const CONTROL_FONT_PX = 15;
export const CONTROL_PAD_PX = 14;

/** Corner radius of controls. */
export const CONTROL_RADIUS_PX = 10;

/** Focus ring thickness (WCAG 2.4.13: at least 2 px) and gap. */
export const FOCUS_RING_PX = 3;

/** θ dial outer radius. */
export const DIAL_RADIUS_PX = 46;

/** Triangle picture-in-picture: size as a share of the canvas's shorter side, clamped (px). */
export const PIP_SIZE_SHARE = 0.32;
export const PIP_MIN_PX = 150;
export const PIP_MAX_PX = 230;
/** Inset padding, title height and side-label size (px). */
export const PIP_PAD_PX = 10;
export const PIP_TITLE_PX = 16;
export const PIP_LABEL_PX = 13;

/** Below this window width (CSS px) the triangle inset starts collapsed so it does not cover the hexagon. */
export const NARROW_SCREEN_PX = 700;

/** Canvas height (CSS px) the HUD rows take: two rows at the top, one at the bottom, plus margins and gaps. */
export const HUD_RESERVED_PX = 2 * EDGE_MARGIN_PX + 3 * CONTROL_HEIGHT_PX + 2 * CONTROL_GAP_PX;

/**
 * Below this canvas width (CSS px) the 3D caption, chapter tag and Pythagorean tiles are left out: the control panel
 * directly under the canvas shows the same narration, chapter and values, and squeezing them in would make the 3D
 * text collide or drop below the legibility floor.
 */
export const NARROW_CANVAS_PX = 520;
