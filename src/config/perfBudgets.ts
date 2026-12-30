// Frame-time budgets for the perf tests, fixed before any measured run (PLAN.md §7.4, §11.2). T is the larger of
// the measured rAF interval and the refresh floor; budgets are multiples of T because rAF deltas jitter around T.

/** Refresh floor (ms): the product target is 60 fps, so a faster panel is never held to a stricter bar. */
export const REFRESH_FLOOR_MS = 1000 / 60;

/** A frame counts as dropped when it takes longer than this multiple of T. */
export const DROPPED_FRAME_FACTOR = 1.5;
/** At most this fraction of frames may be dropped (the primary smoothness metric). */
export const MAX_DROPPED_FRACTION = 0.01;
/** p95 frame time ≤ this × T (1.0 would fail on scheduler jitter alone). */
export const P95_FACTOR = 1.25;
/** p99 frame time ≤ this × T. */
export const P99_FACTOR = 2;
/** GPU p95 ≤ this × T when timestamp queries are available (headroom for slower GPUs). */
export const GPU_P95_FACTOR = 0.6;
/** No main-thread long task above this during interaction (ms; the RAIL/long-task threshold). */
export const MAX_LONG_TASK_MS = 50;
/** Click-to-next-frame latency limit (ms; RAIL's 100 ms response budget). */
export const MAX_INPUT_LATENCY_MS = 100;

/** Warm-up before sampling (ms) and sampling window per scenario (ms). */
export const WARMUP_MS = 1000;
export const SAMPLE_MS = 5000;
/** Repeats per scenario; the report uses the median of the per-run p95s. */
export const RUNS = 5;
/** Relative spread of rAF deltas above which the refresh interval counts as undetermined (fail, never guess). */
export const REFRESH_SPREAD_LIMIT = 0.25;
