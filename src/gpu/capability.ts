// The WebGPU capability gate. Before any canvas mounts it asks for a core WebGPU adapter, checks its limits against
// what the scene needs, creates the device itself (with every feature the adapter offers, so three's timestamp
// queries work), and proves the device can create buffers of every usage three uses. The resulting device is handed
// to three, which then never requests an adapter of its own and so never falls back to WebGL.

import { DEVICE_REQUEST_TIMEOUT_MS, PROBE_BUFFER_BYTES, REQUIRED_LIMITS, type RequiredLimit } from '../config/gpu.ts';

/** Facts about the adapter, recorded for tests and perf reports. */
export interface AdapterFacts {
  readonly vendor: string;
  readonly architecture: string;
  readonly device: string;
  readonly description: string;
  /** True for software or other fallback adapters (perf tests skip on these). */
  readonly isFallbackAdapter: boolean;
  /** Feature names the device was created with. */
  readonly features: readonly string[];
}

/** A successful gate: the device to render with and what we learned. */
export interface GateSuccess {
  readonly ok: true;
  readonly device: GPUDevice;
  readonly facts: AdapterFacts;
}

/** Why the gate refused; each reason maps to a sentence on the "WebGPU required" screen. */
export type GateFailure =
  | { readonly ok: false; readonly reason: 'no-webgpu' }
  | { readonly ok: false; readonly reason: 'no-adapter' }
  | { readonly ok: false; readonly reason: 'timeout' }
  | {
      readonly ok: false;
      readonly reason: 'limit';
      readonly limit: RequiredLimit;
      readonly need: number;
      readonly have: number;
    }
  | { readonly ok: false; readonly reason: 'device-failed'; readonly message: string }
  | { readonly ok: false; readonly reason: 'probe-failed'; readonly message: string };

/** Result of running the gate. */
export type GateResult = GateSuccess | GateFailure;

/**
 * Buffer usages three.js creates (copy, vertex, index, uniform, storage), each probed once.
 * @returns The usage flags.
 */
function probeUsages(): readonly number[] {
  const U = GPUBufferUsage;
  return [
    U.COPY_SRC | U.COPY_DST,
    U.VERTEX | U.COPY_DST,
    U.INDEX | U.COPY_DST,
    U.UNIFORM | U.COPY_DST,
    U.STORAGE | U.COPY_DST | U.COPY_SRC,
  ];
}

/**
 * Resolves `promise` or rejects with a 'timeout' marker after `ms` milliseconds; a late result is passed to
 * `onLate` (to destroy a device that arrives after we gave up).
 * @param promise - Work to wait for.
 * @param ms - Time limit in milliseconds.
 * @param onLate - Called with the value if it arrives after the deadline.
 * @returns The value, or the string 'timeout'.
 */
async function within<T>(promise: Promise<T>, ms: number, onLate?: (value: T) => void): Promise<T | 'timeout'> {
  let timedOut = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<'timeout'>((resolve) => {
    timer = setTimeout(() => {
      timedOut = true;
      resolve('timeout');
    }, ms);
  });
  void promise.then((v) => {
    if (timedOut) onLate?.(v);
  });
  try {
    return await Promise.race([promise, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Runs the capability gate.
 * @param gpu - navigator.gpu, or undefined when the browser has no WebGPU (injectable for unit tests).
 * @param timeoutMs - Time allowed for adapter + device (defaults to the configured policy).
 * @returns The device and adapter facts, or the reason for refusal. Never throws.
 */
export async function runGate(
  gpu: GPU | undefined,
  timeoutMs: number = DEVICE_REQUEST_TIMEOUT_MS,
): Promise<GateResult> {
  if (!gpu) return { ok: false, reason: 'no-webgpu' };
  const started = Date.now();
  const remaining = () => Math.max(0, timeoutMs - (Date.now() - started));
  try {
    // Core feature level (the default); no powerPreference, which an adapter can fail to match.
    const adapter = await within(gpu.requestAdapter(), remaining());
    if (adapter === 'timeout') return { ok: false, reason: 'timeout' };
    if (adapter === null) return { ok: false, reason: 'no-adapter' };

    for (const name of Object.keys(REQUIRED_LIMITS) as RequiredLimit[]) {
      const need = REQUIRED_LIMITS[name];
      const have = adapter.limits[name];
      if (typeof have !== 'number' || have < need)
        return { ok: false, reason: 'limit', limit: name, need, have: typeof have === 'number' ? have : 0 };
    }

    const features = [...adapter.features] as GPUFeatureName[];
    const requiredLimits: Record<string, number> = { ...REQUIRED_LIMITS };
    const device = await within(
      adapter.requestDevice({ requiredFeatures: features, requiredLimits }),
      remaining(),
      (late) => late.destroy(),
    );
    if (device === 'timeout') return { ok: false, reason: 'timeout' };

    const probe = await probeDevice(device);
    if (probe !== null) {
      device.destroy();
      return { ok: false, reason: 'probe-failed', message: probe };
    }

    const info = adapter.info;
    const facts: AdapterFacts = {
      vendor: info.vendor,
      architecture: info.architecture,
      device: info.device,
      description: info.description,
      isFallbackAdapter: info.isFallbackAdapter,
      features: [...device.features].sort(),
    };
    return { ok: true, device, facts };
  } catch (error) {
    return { ok: false, reason: 'device-failed', message: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * Creates one mapped buffer of each usage inside validation and out-of-memory error scopes, and reports any error.
 * Every scope pushed is popped on every path, so a destroyed device never leaves scopes open.
 * @param device - The new device.
 * @returns null when every buffer worked, else the error message.
 */
async function probeDevice(device: GPUDevice): Promise<string | null> {
  device.pushErrorScope('validation');
  device.pushErrorScope('out-of-memory');
  let thrown: string | null = null;
  try {
    for (const usage of probeUsages()) {
      const buffer = device.createBuffer({ size: PROBE_BUFFER_BYTES, usage, mappedAtCreation: true });
      buffer.unmap();
      buffer.destroy();
    }
  } catch (error) {
    thrown = error instanceof Error ? error.message : String(error);
  }
  const oom = await device.popErrorScope();
  const validation = await device.popErrorScope();
  return thrown ?? oom?.message ?? validation?.message ?? null;
}

/**
 * One sentence explaining a gate failure, for the "WebGPU required" screen and the live region.
 * @param failure - The failure.
 * @returns Plain-language explanation.
 */
export function describeFailure(failure: GateFailure): string {
  switch (failure.reason) {
    case 'no-webgpu':
      return 'This browser does not support WebGPU.';
    case 'no-adapter':
      return 'WebGPU is available, but no graphics adapter was offered (it may be disabled or blocklisted).';
    case 'timeout':
      return 'The graphics adapter took too long to start.';
    case 'limit':
      return `The graphics adapter's ${failure.limit} is ${failure.have}; this app needs at least ${failure.need}.`;
    case 'device-failed':
      return `The graphics device could not be created: ${failure.message}`;
    case 'probe-failed':
      return `The graphics device failed a basic check: ${failure.message}`;
  }
}
