// The app's state and every transition, as a pure reducer so the lesson, the playground and the URL encoding are
// unit-tested without React or a GPU. The zustand store (store.ts) wraps it; the 3D scene and the DOM mirror both
// dispatch these same actions, so the two views cannot drift apart.

import type { Chain } from '../domain/combine.ts';
import type { ChainOp } from '../domain/poly.ts';
import { combine } from '../domain/combine.ts';
import type { NodeId, PythagoreanTriangle } from '../domain/hexagon.ts';
import { verifyChains, type Verdict } from '../domain/verify.ts';
import { DEFAULT_THETA, MAX_CHAIN_TERMS } from '../config/playground.ts';
import { NARROW_SCREEN_PX } from '../config/hud.ts';
import { CHAPTERS, narrationText, type CameraPose } from './chapters.ts';
import { explainChain } from './explain.ts';

/** Lesson or free play. */
export type Mode = 'lesson' | 'playground';

/** Which build-and-check side is being edited. */
export type BuildSide = 'lhs' | 'rhs';

/** Playground state. */
export interface PlaygroundState {
  /** The chain being built, or null before the first corner is picked. */
  readonly chain: Chain | null;
  /** The current operator: each tapped corner is applied with it. Sticky (stays until changed), × by default, so a
   * learner can tap corner after corner without pressing anything in between. */
  readonly op: ChainOp;
  /** Undo and redo stacks of whole chains. */
  readonly past: readonly (Chain | null)[];
  readonly future: readonly (Chain | null)[];
  /** Selected Pythagorean triangle, if any. */
  readonly triangle: PythagoreanTriangle['id'] | null;
  /** Build-and-check: saved left side (the chain becomes the right side), and the verdict. */
  readonly buildLeft: Chain | null;
  readonly verdict: Verdict | null;
}

/** The whole app state. */
export interface AppState {
  readonly mode: Mode;
  readonly chapter: number;
  readonly step: number;
  /** Angle in radians for values, value mode and the numeric check. */
  readonly theta: number;
  readonly valueMode: boolean;
  readonly playground: PlaygroundState;
  /** Quiz answers by step id: the picked node and whether it was right. */
  readonly quiz: Readonly<Record<string, { readonly picked: NodeId; readonly correct: boolean }>>;
  readonly reducedMotion: boolean;
  /** A camera move request; the nonce makes repeated requests for the same pose observable. */
  readonly cameraRequest: { readonly pose: CameraPose | 'reset'; readonly nonce: number };
  /** Latest live-region sentence. */
  readonly announcement: string;
  /** Id of the focused control, mirrored by the 3D focus ring. */
  readonly focusId: string | null;
  /** Whether the triangle picture-in-picture is expanded (tap it to toggle). */
  readonly pipOpen: boolean;
  /** Whether lesson graphics loop (off under reduced motion; WCAG 2.2.2 requires a way to pause looping motion). */
  readonly animating: boolean;
}

/** Every action. */
export type Action =
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'goto'; chapter: number; step?: number }
  | { type: 'theta'; value: number }
  | { type: 'valueMode'; on: boolean }
  | { type: 'playground'; on: boolean }
  | { type: 'pick'; node: NodeId }
  | { type: 'op'; op: ChainOp }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'clear' }
  | { type: 'triangle'; id: PythagoreanTriangle['id'] | null }
  | { type: 'saveLeft' }
  | { type: 'check' }
  | { type: 'answer'; node: NodeId }
  | { type: 'reducedMotion'; on: boolean }
  | { type: 'camera'; pose: CameraPose | 'reset' }
  | { type: 'focus'; id: string | null }
  | { type: 'pip'; open: boolean }
  | { type: 'animate'; on: boolean }
  | { type: 'restore'; state: Partial<AppState> };

/** The empty playground. */
export const EMPTY_PLAYGROUND: PlaygroundState = {
  chain: null,
  op: 'mul',
  past: [],
  future: [],
  triangle: null,
  buildLeft: null,
  verdict: null,
};

/**
 * Whether the screen is narrow enough that the triangle inset should start collapsed (it would cover the hexagon).
 * @returns True below the narrow-screen width; false where there is no window (unit tests).
 */
function narrowScreen(): boolean {
  return typeof window !== 'undefined' && window.innerWidth < NARROW_SCREEN_PX;
}

/**
 * Initial state.
 * @param reducedMotion - The user's OS preference.
 * @returns State at chapter 00, step 0.
 */
export function initialState(reducedMotion: boolean): AppState {
  return {
    mode: 'lesson',
    chapter: 0,
    step: 0,
    theta: DEFAULT_THETA,
    valueMode: false,
    playground: EMPTY_PLAYGROUND,
    quiz: {},
    reducedMotion,
    cameraRequest: { pose: 'front', nonce: 0 },
    announcement: lessonAnnouncement(0, 0),
    focusId: null,
    pipOpen: !narrowScreen(),
    animating: !reducedMotion,
  };
}

/**
 * Live-region sentence for a lesson step: "Chapter 02, Quotients, step 2 of 4. <narration>".
 * @param chapter - Chapter index.
 * @param step - Step index.
 * @returns The sentence.
 */
export function lessonAnnouncement(chapter: number, step: number): string {
  const c = CHAPTERS[chapter];
  const s = c?.steps[step];
  if (!c || !s) return '';
  return `Chapter ${c.number}, ${c.title}, step ${step + 1} of ${c.steps.length}. ${narrationText(s)}`;
}

/**
 * Moves to a lesson position and requests that step's camera pose.
 * @param state - Current state.
 * @param chapter - Target chapter (clamped).
 * @param step - Target step (clamped).
 * @returns New state.
 */
function moveTo(state: AppState, chapter: number, step: number): AppState {
  const ch = Math.max(0, Math.min(CHAPTERS.length - 1, chapter));
  const steps = CHAPTERS[ch]!.steps;
  const st = Math.max(0, Math.min(steps.length - 1, step));
  return {
    ...state,
    mode: 'lesson',
    chapter: ch,
    step: st,
    announcement: lessonAnnouncement(ch, st),
    cameraRequest: { pose: steps[st]!.camera, nonce: state.cameraRequest.nonce + 1 },
  };
}

/**
 * Replaces the chain, pushing the old one on the undo stack and clearing redo and the verdict.
 * @param state - Current state.
 * @param chain - New chain.
 * @param announcement - Sentence to announce.
 * @returns New state.
 */
function setChain(state: AppState, chain: Chain | null, announcement: string): AppState {
  const pg = state.playground;
  return {
    ...state,
    playground: { ...pg, chain, past: [...pg.past, pg.chain], future: [], verdict: null },
    announcement,
  };
}

/** What a tapped corner does under each operator. */
const OP_VERB: Readonly<Record<ChainOp, string>> = { mul: 'multiply', div: 'divide', add: 'add', sub: 'subtract' };

/**
 * Applies an action.
 * @param state - Current state.
 * @param action - Action.
 * @returns The next state (the same object when nothing changes).
 */
export function reduce(state: AppState, action: Action): AppState {
  const pg = state.playground;
  switch (action.type) {
    case 'next': {
      if (state.mode !== 'lesson') return state;
      const steps = CHAPTERS[state.chapter]!.steps;
      if (state.step + 1 < steps.length) return moveTo(state, state.chapter, state.step + 1);
      if (state.chapter + 1 < CHAPTERS.length) return moveTo(state, state.chapter + 1, 0);
      return reduce(state, { type: 'playground', on: true });
    }
    case 'prev': {
      if (state.mode === 'playground')
        return moveTo(state, CHAPTERS.length - 1, CHAPTERS[CHAPTERS.length - 1]!.steps.length - 1);
      if (state.step > 0) return moveTo(state, state.chapter, state.step - 1);
      if (state.chapter > 0) return moveTo(state, state.chapter - 1, CHAPTERS[state.chapter - 1]!.steps.length - 1);
      return state;
    }
    case 'goto':
      return moveTo(state, action.chapter, action.step ?? 0);
    case 'theta':
      return { ...state, theta: action.value };
    case 'valueMode':
      // Columns rise toward the viewer, so value mode tilts the camera to show their height.
      return {
        ...state,
        valueMode: action.on,
        announcement: action.on ? 'Value mode on: corners rise to their value at theta.' : 'Value mode off.',
        cameraRequest: { pose: action.on ? 'tilt' : 'front', nonce: state.cameraRequest.nonce + 1 },
      };
    case 'playground':
      return action.on
        ? {
            ...state,
            mode: 'playground',
            announcement: 'Playground. Pick a corner, then times or divide, then another corner.',
            cameraRequest: { pose: 'tilt', nonce: state.cameraRequest.nonce + 1 },
          }
        : moveTo(state, state.chapter, state.step);
    case 'pick': {
      if (state.mode !== 'playground') return state;
      if (pg.chain === null) {
        const name = action.node === 'one' ? 'one' : action.node;
        return setChain(state, { first: action.node, steps: [] }, `${name}. Tap more corners to ${OP_VERB[pg.op]}.`);
      }
      if (pg.chain.steps.length + 1 >= MAX_CHAIN_TERMS) {
        return {
          ...state,
          announcement: `A chain can have at most ${MAX_CHAIN_TERMS} terms. Undo or clear to continue.`,
        };
      }
      const chain: Chain = { first: pg.chain.first, steps: [...pg.chain.steps, { op: pg.op, node: action.node }] };
      return setChain(state, chain, explainChain(chain, state.theta).speech);
    }
    case 'op':
      if (state.mode !== 'playground') return state;
      return {
        ...state,
        playground: { ...pg, op: action.op },
        announcement: `Tapped corners now ${OP_VERB[action.op]}.`,
      };
    case 'undo': {
      const prev = pg.past[pg.past.length - 1];
      if (pg.past.length === 0 || prev === undefined) return { ...state, announcement: 'Nothing to undo.' };
      return {
        ...state,
        playground: { ...pg, chain: prev, past: pg.past.slice(0, -1), future: [pg.chain, ...pg.future], verdict: null },
        announcement: prev ? `Undone. ${explainChain(prev, state.theta).speech}` : 'Undone. Nothing selected.',
      };
    }
    case 'redo': {
      const next = pg.future[0];
      if (pg.future.length === 0 || next === undefined) return { ...state, announcement: 'Nothing to redo.' };
      return {
        ...state,
        playground: { ...pg, chain: next, past: [...pg.past, pg.chain], future: pg.future.slice(1), verdict: null },
        announcement: next ? `Redone. ${explainChain(next, state.theta).speech}` : 'Redone.',
      };
    }
    case 'clear':
      if (pg.chain === null && pg.buildLeft === null) return state;
      return {
        ...state,
        playground: { ...pg, chain: null, past: [...pg.past, pg.chain], future: [], verdict: null, buildLeft: null },
        announcement: 'Cleared.',
      };
    case 'triangle':
      return {
        ...state,
        playground: { ...pg, triangle: action.id },
        announcement: action.id ? `Triangle ${action.id.replace('-', ' and ')} selected.` : 'Triangle cleared.',
      };
    case 'saveLeft':
      if (pg.chain === null) return { ...state, announcement: 'Build a left side first.' };
      return {
        ...state,
        playground: {
          ...pg,
          buildLeft: pg.chain,
          chain: null,
          past: [...pg.past, pg.chain],
          future: [],
          verdict: null,
        },
        announcement: 'Left side saved. Now build the right side.',
      };
    case 'check': {
      if (pg.buildLeft === null || pg.chain === null) return { ...state, announcement: 'Build both sides first.' };
      const verdict = verifyChains(pg.buildLeft, pg.chain);
      return {
        ...state,
        playground: { ...pg, verdict },
        announcement: verdict.verdict === 'true' ? 'True.' : 'False. A counterexample is shown.',
      };
    }
    case 'answer': {
      const s = CHAPTERS[state.chapter]?.steps[state.step];
      if (state.mode !== 'lesson' || !s?.quiz) return state;
      const right = combine(s.quiz.left, s.quiz.op, s.quiz.right).node;
      const correct = right === action.node;
      const name = action.node === 'one' ? 'one' : action.node;
      return {
        ...state,
        quiz: { ...state.quiz, [s.id]: { picked: action.node, correct } },
        announcement: correct ? `Correct: ${name}.` : `Not quite: ${name}. Try again.`,
      };
    }
    case 'reducedMotion':
      return { ...state, reducedMotion: action.on, animating: action.on ? false : state.animating };
    case 'animate':
      return { ...state, animating: action.on, announcement: action.on ? 'Animation playing.' : 'Animation paused.' };
    case 'camera':
      return {
        ...state,
        cameraRequest: { pose: action.pose, nonce: state.cameraRequest.nonce + 1 },
        announcement: action.pose === 'reset' ? 'View reset.' : state.announcement,
      };
    case 'pip':
      return {
        ...state,
        pipOpen: action.open,
        announcement: action.open ? 'Triangle view shown.' : 'Triangle view hidden.',
      };
    case 'focus':
      return state.focusId === action.id ? state : { ...state, focusId: action.id };
    case 'restore':
      return { ...state, ...action.state };
  }
}
