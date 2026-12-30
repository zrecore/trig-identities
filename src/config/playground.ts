// Playground policy.

/** Most terms in a chain (first node plus steps): enough for "a × b ÷ c × d" and still readable in 3D. */
export const MAX_CHAIN_TERMS = 5;

/** Starting angle (radians): 30°, where every function is defined and the values are familiar (sin = 0.5). */
export const DEFAULT_THETA = Math.PI / 6;

/** θ slider range and step, in degrees (one full turn; 1° steps are fine enough to scrub through poles). */
export const THETA_MIN_DEG = 0;
export const THETA_MAX_DEG = 360;
export const THETA_STEP_DEG = 1;

/** Seed for the quick-test challenge generator (shared links replay the same questions). */
export const CHALLENGE_SEED = 20261230;
