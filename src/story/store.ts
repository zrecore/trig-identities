// The app store: the pure reducer behind a zustand hook. The 3D scene and the DOM mirror subscribe to slices and
// dispatch the same actions. The store also exposes a read-only snapshot on window.__scene for tests.

import { create } from 'zustand';
import { initialState, reduce, type Action, type AppState } from './reducer.ts';

/** The store: state plus dispatch. */
export interface Store extends AppState {
  readonly dispatch: (action: Action) => void;
}

/**
 * Whether the OS asks for reduced motion (false where matchMedia is unavailable, e.g. unit tests).
 * @returns The preference.
 */
function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** The app store hook. */
export const useStore = create<Store>((set) => ({
  ...initialState(prefersReducedMotion()),
  dispatch: (action) => set((s) => reduce(s, action)),
}));

/**
 * Dispatches an action from outside React (keyboard handlers, URL sync).
 * @param action - Action.
 */
export function dispatch(action: Action): void {
  useStore.getState().dispatch(action);
}
