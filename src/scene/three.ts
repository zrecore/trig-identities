// Registers three's WebGPU build (three/webgpu: node materials, WebGPU-ready objects) with React Three Fiber, so JSX
// elements like <mesh> and <meshBasicNodeMaterial> create the WebGPU-capable classes. Import once before any canvas.

import * as THREE from 'three/webgpu';
import { extend, type ThreeToJSXElements } from '@react-three/fiber';

declare module '@react-three/fiber' {
  /** JSX elements for every class in three/webgpu (node materials included). */
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type -- R3F's documented WebGPU augmentation pattern.
  interface ThreeElements extends ThreeToJSXElements<typeof THREE> {}
}

extend(THREE as unknown as Parameters<typeof extend>[0]);

export { THREE };
