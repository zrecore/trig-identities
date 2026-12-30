// Numeric policy for evaluating and verifying identities: when a value counts as a pole, how close two sides must
// be, and which angles the verifier samples. One place, each value with its reason.

/**
 * A base function whose magnitude is below this is treated as zero when it would be divided by (a pole). Chosen
 * well above double rounding near multiples of π/2 (cos(π/2) ≈ 6e-17) and well below any value we display (3 dp).
 */
export const POLE_EPSILON = 1e-9;

/** Largest magnitude still shown as a number; beyond it the value reads "undefined" (|tan| > 1e6 is a pole in practice). */
export const MAX_DISPLAY_MAGNITUDE = 1e6;

/** Two sides agree when |lhs − rhs| ≤ this × max(1, |lhs|, |rhs|) (relative tolerance for double arithmetic). */
export const IDENTITY_RELATIVE_TOLERANCE = 1e-9;

/** A claimed identity is false when the sides differ by more than this relative amount at a defined angle. */
export const COUNTEREXAMPLE_RELATIVE_GAP = 1e-6;

/**
 * Angles (radians) the verifier evaluates both sides at. Irrational-looking values avoid landing on poles or on
 * special angles where unequal expressions can coincide; a polynomial identity in sin and cos that holds at this
 * many generic points is overwhelmingly likely to hold everywhere.
 */
export const VERIFY_ANGLES: readonly number[] = [
  0.3127, 0.7316, 1.0491, 1.3779, 1.9043, 2.4518, 2.8761, 3.4419, 3.9907, 4.4123, 4.8833, 5.3317, 5.8721, 6.1009,
  -0.5517, -1.2263,
];

/** Decimal places for values shown on screen (the video's level of precision for a quick numeric check). */
export const DISPLAY_DECIMALS = 3;
