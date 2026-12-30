// Builds three's WebGPURenderer for React Three Fiber on the device the capability gate created, and refuses any
// renderer that did not end up on the WebGPU backend. three r188 has no option to disable its WebGL 2 fallback, so
// passing our own device (three then skips its own adapter request) plus this assertion is what enforces WebGPU.

import { WebGPURenderer } from 'three/webgpu';
import { RENDERER_INIT_TIMEOUT_MS } from '../config/gpu.ts';

/** Thrown when the renderer is not on WebGPU; the app shows the "WebGPU required" screen. */
export class NotWebGPUError extends Error {
  /**
   * @param message - What went wrong.
   */
  constructor(message: string) {
    super(message);
    this.name = 'NotWebGPUError';
  }
}

/** The fields of three's backend we inspect (typed loosely: three does not export the backend classes' types). */
interface BackendFlags {
  readonly isWebGPUBackend?: boolean;
  readonly isWebGLBackend?: boolean;
  readonly compatibilityMode?: boolean;
}

/**
 * Throws unless the renderer runs on three's WebGPU backend in core (not compatibility) mode.
 * @param renderer - An initialized renderer.
 * @throws {NotWebGPUError} On the WebGL backend or in compatibility mode.
 */
export function assertWebGPU(renderer: { backend: unknown }): void {
  const b = renderer.backend as BackendFlags;
  if (b.isWebGPUBackend !== true)
    throw new NotWebGPUError('three.js started on its WebGL backend; this app requires WebGPU.');
  if (b.compatibilityMode === true)
    throw new NotWebGPUError('WebGPU is running in compatibility mode; this app requires core WebGPU.');
}

/**
 * An R3F `gl` factory: creates the renderer on `device`, waits for init within the time limit, and asserts WebGPU.
 * @param device - The device from the capability gate.
 * @param onFailure - Called with the error when init times out or the backend is wrong.
 * @returns The async factory R3F calls with the canvas.
 */
export function rendererFactory(device: GPUDevice, onFailure: (error: Error) => void) {
  return async (props: { canvas: HTMLCanvasElement | OffscreenCanvas }): Promise<WebGPURenderer> => {
    const renderer = new WebGPURenderer({
      canvas: props.canvas as HTMLCanvasElement,
      device,
      antialias: true,
      alpha: false,
    });
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const outcome = await Promise.race([
        renderer.init().then(() => 'ok' as const),
        new Promise<'late'>((resolve) => {
          timer = setTimeout(() => resolve('late'), RENDERER_INIT_TIMEOUT_MS);
        }),
      ]);
      if (outcome === 'late') throw new NotWebGPUError('The WebGPU renderer took too long to start.');
      assertWebGPU(renderer);
      return renderer;
    } catch (error) {
      const e = error instanceof Error ? error : new Error(String(error));
      onFailure(e);
      throw e;
    } finally {
      clearTimeout(timer);
    }
  };
}
