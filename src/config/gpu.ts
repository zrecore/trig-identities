// What the scene needs from the GPU, and how long starting it may take. The capability gate compares the adapter's
// real limits against these before requesting a device, and names any shortfall on the "WebGPU required" screen.

/**
 * Minimum adapter limits the scene relies on. Values are the WebGPU spec's guaranteed defaults where that is
 * enough, so any conformant core adapter passes; raise one only when a feature needs more, and say which.
 */
export const REQUIRED_LIMITS = {
  /** Glyph and environment textures stay within the spec default (8192). */
  maxTextureDimension2D: 8192,
  /** Instance buffers for nodes, edges, lattice points and glyphs are far below the spec default (256 MiB). */
  maxBufferSize: 268_435_456,
  /** three's node materials use up to 4 bind groups (the spec default). */
  maxBindGroups: 4,
  /** Uniform buffers per stage used by three's renderer (spec default 12). */
  maxUniformBuffersPerShaderStage: 12,
} as const satisfies Partial<Record<keyof GPUSupportedLimits, number>>;

/** Name of a limit the gate checks. */
export type RequiredLimit = keyof typeof REQUIRED_LIMITS;

/**
 * Time allowed for requestAdapter + requestDevice together (ms). Software adapters have been seen taking about two
 * minutes when several browsers start at once; a real GPU answers in well under a second.
 */
export const DEVICE_REQUEST_TIMEOUT_MS = 10_000;

/** Time allowed for WebGPURenderer.init() (ms); generous enough for busy machines, short enough to report failure. */
export const RENDERER_INIT_TIMEOUT_MS = 8_000;

/** Size in bytes of each probe buffer (small; the probe only checks that buffers of each usage can be created). */
export const PROBE_BUFFER_BYTES = 32;

/** Upper bound on device pixel ratio used for rendering (detail vs fill-rate; revisit with perf reports). */
export const MAX_DPR = 2;
