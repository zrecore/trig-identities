// The lesson: chapters 00–06 and their steps, re-authored from the hexagon mnemonic the source video teaches (our
// own wording, not the video's script). Each step says what to show: narration with emphasized words, which
// labels are visible, which nodes/edges/triangles light up, the equations on screen, and the camera pose.

import {
  neighbours,
  opposite,
  RING,
  step,
  type CornerId,
  type Direction,
  type NodeId,
  type PythagoreanTriangle,
} from '../domain/hexagon.ts';
import { eq, fn, frac, group, mul, num, sum, UNKNOWN, type Equation } from '../domain/mathAst.ts';
import { allIdentities } from '../domain/identities.ts';

/** A run of narration text; emphasized runs are drawn in the accent color. */
export interface NarrationRun {
  readonly text: string;
  readonly emphasis?: boolean;
}

/** An edge between two nodes (rim edges, spokes to the center, or a diagonal through it). */
export type Edge = readonly [NodeId, NodeId];

/** A traversal arc around the rim, from a corner, in a direction, for a number of steps. */
export interface Arc {
  readonly from: CornerId;
  readonly direction: Direction;
  readonly steps: number;
}

/** Which labels are drawn. */
export type LabelSet = 'none' | 'left' | 'all';

/** Named camera poses (positions are computed by the camera rig from the viewport). */
export type CameraPose = 'front' | 'tilt' | 'low' | 'top';

/** One step of a chapter. */
export interface Step {
  readonly id: string;
  readonly narration: readonly NarrationRun[];
  readonly labels: LabelSet;
  /** How much of the hexagon is drawn in set-up: 0 nothing, 1 outline, 2 + spokes, 3 + center. */
  readonly build?: 0 | 1 | 2 | 3;
  readonly nodes?: readonly NodeId[];
  readonly edges?: readonly Edge[];
  readonly arcs?: readonly Arc[];
  readonly triangles?: readonly PythagoreanTriangle['id'][];
  /** Equations on screen, oldest first; the last is current. */
  readonly equations?: readonly Equation[];
  /** Show the "not in the formula booklet" callout around these equation indexes. */
  readonly bookletCallout?: readonly number[];
  /** The equations are successive lines of solving one equation (each equivalent to the first), not identities. */
  readonly solving?: true;
  /** A note under the equations (e.g. "a quadratic in sec x"). */
  readonly note?: string;
  /** Quiz: the question and the answer choices; the answer is checked by the domain engine. */
  readonly quiz?: { readonly left: CornerId; readonly op: 'mul' | 'div'; readonly right: CornerId };
  readonly camera: CameraPose;
}

/** A chapter. */
export interface Chapter {
  /** Two-digit number as shown in the tag. */
  readonly number: string;
  /** Short title (tag and picker). */
  readonly title: string;
  readonly steps: readonly Step[];
}

/**
 * Plain narration helper: alternating plain and emphasized strings, starting plain.
 * @param parts - Strings; odd positions are emphasized.
 * @returns Narration runs.
 */
function say(...parts: string[]): NarrationRun[] {
  return parts.filter((p) => p.length > 0).map((text, i) => ({ text, emphasis: i % 2 === 1 }));
}

const spokes = (c: CornerId): Edge => ['one', c];
const diagonal = (c: CornerId): Edge[] => [spokes(c), spokes(opposite(c))];
const rimPath = (from: CornerId, d: Direction, n: number): Edge[] => {
  const out: Edge[] = [];
  let c = from;
  for (let i = 0; i < n; i++) {
    const next = step(c, d);
    out.push([c, next]);
    c = next;
  }
  return out;
};
const ids = allIdentities();
const byKind = (k: string) => ids.filter((i) => i.kind === k).map((i) => i.equation);

/** The pythagorean identities in triangle order. */
const PYTH = byKind('pythagorean');

/** The exam example, step by step (variable x, as an exam would write it). */
const EXAM_1 = eq(sum([fn('tan', 2, 'x'), fn('sec', 1, 'x')]), num(1));
const EXAM_2 = eq(sum([group(sum([fn('sec', 2, 'x'), [-1, num(1)]])), fn('sec', 1, 'x')]), num(1));
const EXAM_3 = eq(sum([fn('sec', 2, 'x'), fn('sec', 1, 'x'), [-1, num(2)]]), num(0));
const EXAM_4 = eq(
  mul([group(sum([fn('sec', 1, 'x'), num(2)])), group(sum([fn('sec', 1, 'x'), [-1, num(1)]]))], false),
  num(0),
);

/** All chapters in order. */
export const CHAPTERS: readonly Chapter[] = [
  {
    number: '00',
    title: 'Set up',
    steps: [
      {
        id: 'setup-hexagon',
        narration: say('Twenty-seven identities, or ', 'one hexagon', '. Start by drawing it.'),
        labels: 'none',
        build: 1,
        camera: 'front',
      },
      {
        id: 'setup-center',
        narration: say('Join the corners through the middle and write ', '1', ' at the center.'),
        labels: 'none',
        build: 3,
        camera: 'front',
      },
      {
        id: 'setup-left',
        narration: say('Down the left side: ', 'sin, tan, sec', '.'),
        labels: 'left',
        build: 3,
        nodes: ['sin', 'tan', 'sec'],
        camera: 'front',
      },
      {
        id: 'setup-right',
        narration: say('Down the right side: ', 'cos, cot, cosec', '. That is the whole tool.'),
        labels: 'all',
        build: 3,
        nodes: ['cos', 'cot', 'cosec'],
        camera: 'front',
      },
    ],
  },
  {
    number: '01',
    title: 'Reciprocals',
    steps: [
      {
        id: 'recip-rule',
        narration: say('', 'Opposite', ' corners multiply to make one.'),
        labels: 'all',
        edges: RING.slice(0, 3).flatMap(diagonal),
        nodes: [...RING],
        camera: 'tilt',
      },
      ...(['sin', 'cos', 'tan'] as const).map<Step>((c) => ({
        id: `recip-${c}`,
        narration: say('So ', `${c} × ${opposite(c)} = 1`, `, which means ${c} is one over ${opposite(c)}.`),
        labels: 'all',
        edges: diagonal(c),
        nodes: [c, opposite(c), 'one'],
        equations: [eq(mul([fn(c), fn(opposite(c))]), num(1)), eq(fn(c), frac(num(1), fn(opposite(c))))],
        camera: 'tilt',
      })),
    ],
  },
  {
    number: '02',
    title: 'Quotients',
    steps: [
      {
        id: 'quot-rule',
        narration: say('Go ', 'either way round', ': a corner is the next corner over the one after.'),
        labels: 'all',
        arcs: [{ from: 'tan', direction: 'cw', steps: 2 }],
        camera: 'front',
      },
      {
        id: 'quot-cw',
        narration: say('Clockwise from tan: ', 'tan = sin over cos', '.'),
        labels: 'all',
        nodes: ['tan', 'sin', 'cos'],
        edges: rimPath('tan', 'cw', 2),
        arcs: [{ from: 'tan', direction: 'cw', steps: 2 }],
        equations: [eq(fn('tan'), frac(fn('sin'), fn('cos')))],
        camera: 'front',
      },
      {
        id: 'quot-ccw',
        narration: say('Counter-clockwise: ', 'tan = sec over cosec', '. Both are true.'),
        labels: 'all',
        nodes: ['tan', 'sec', 'cosec'],
        edges: rimPath('tan', 'ccw', 2),
        arcs: [{ from: 'tan', direction: 'ccw', steps: 2 }],
        equations: [eq(fn('tan'), frac(fn('sin'), fn('cos'))), eq(fn('tan'), frac(fn('sec'), fn('cosec')))],
        camera: 'front',
      },
      {
        id: 'quot-all',
        narration: say('It works from ', 'every corner', ', both ways: twelve identities.'),
        labels: 'all',
        nodes: [...RING],
        equations: byKind('quotient').slice(0, 4),
        camera: 'tilt',
      },
    ],
  },
  {
    number: '03',
    title: 'Products',
    steps: [
      {
        id: 'prod-rule',
        narration: say('Every corner is the product of its ', 'two neighbours', '.'),
        labels: 'all',
        nodes: [...RING],
        camera: 'front',
      },
      ...(['sin', 'cos', 'cot'] as const).map<Step>((c) => {
        const [l, r] = neighbours(c);
        return {
          id: `prod-${c}`,
          narration: say('', `${c} = ${l} × ${r}`, '.'),
          labels: 'all',
          nodes: [c, l, r],
          edges: [
            [c, l],
            [c, r],
          ],
          equations: [eq(fn(c), mul([fn(l), fn(r)], false))],
          camera: 'front',
        };
      }),
    ],
  },
  {
    number: '04',
    title: 'Pythagorean',
    steps: [
      {
        id: 'pyth-shade',
        narration: say('Shade the three triangles that ', 'point down', '.'),
        labels: 'all',
        triangles: ['sin-cos', 'tan-one', 'one-cot'],
        camera: 'tilt',
      },
      {
        id: 'pyth-1',
        narration: say('In each, the two top corners ', 'squared', ' add up to the bottom corner squared.'),
        labels: 'all',
        triangles: ['sin-cos'],
        nodes: ['sin', 'cos', 'one'],
        equations: [PYTH[0]!],
        camera: 'tilt',
      },
      {
        id: 'pyth-2',
        narration: say('', 'tan² + 1 = sec²', '.'),
        labels: 'all',
        triangles: ['tan-one'],
        nodes: ['tan', 'one', 'sec'],
        equations: PYTH.slice(0, 2),
        camera: 'tilt',
      },
      {
        id: 'pyth-3',
        narration: say('And ', '1 + cot² = cosec²', '.'),
        labels: 'all',
        triangles: ['one-cot'],
        nodes: ['one', 'cot', 'cosec'],
        equations: PYTH,
        camera: 'tilt',
      },
      {
        id: 'pyth-booklet',
        narration: say('These three are ', 'not in the formula booklet', ', and now you never need them to be.'),
        labels: 'all',
        triangles: ['sin-cos', 'tan-one', 'one-cot'],
        equations: PYTH,
        bookletCallout: [0, 1, 2],
        camera: 'front',
      },
    ],
  },
  {
    number: '05',
    title: 'In the exam',
    steps: [
      {
        id: 'exam-1',
        solving: true,
        narration: say('An exam question: solve ', 'tan²x + sec x = 1', '.'),
        labels: 'all',
        triangles: ['tan-one'],
        equations: [EXAM_1],
        camera: 'front',
      },
      {
        id: 'exam-2',
        solving: true,
        narration: say('The tan triangle says ', 'swap tan² for sec² − 1', '.'),
        labels: 'all',
        triangles: ['tan-one'],
        nodes: ['tan', 'sec'],
        equations: [EXAM_1, EXAM_2],
        camera: 'front',
      },
      {
        id: 'exam-3',
        solving: true,
        narration: say('Now it is a ', 'quadratic in sec x', '.'),
        labels: 'all',
        equations: [EXAM_1, EXAM_2, EXAM_3],
        note: 'a quadratic in sec x',
        camera: 'front',
      },
      {
        id: 'exam-4',
        solving: true,
        narration: say('Factorise: ', 'sec x = 1 or sec x = −2', '.'),
        labels: 'all',
        equations: [EXAM_2, EXAM_3, EXAM_4],
        camera: 'front',
      },
    ],
  },
  {
    number: '06',
    title: 'Quick test',
    steps: [
      {
        id: 'quiz-1',
        narration: say('Use the ', 'hexagon', ': what is sin θ × sec θ?'),
        labels: 'all',
        nodes: ['sin', 'sec'],
        equations: [eq(mul([fn('sin'), fn('sec')]), UNKNOWN)],
        quiz: { left: 'sin', op: 'mul', right: 'sec' },
        camera: 'front',
      },
      {
        id: 'quiz-2',
        narration: say('One more: what is ', 'cos θ ÷ cot θ', '?'),
        labels: 'all',
        nodes: ['cos', 'cot'],
        equations: [eq(frac(fn('cos'), fn('cot')), UNKNOWN)],
        quiz: { left: 'cos', op: 'div', right: 'cot' },
        camera: 'front',
      },
      {
        id: 'quiz-done',
        narration: say('Now try your own in the ', 'Playground', '.'),
        labels: 'all',
        nodes: [...RING],
        camera: 'tilt',
      },
    ],
  },
];

/**
 * Flattened narration text of a step (for captions, the live region and tests).
 * @param s - Step.
 * @returns The sentence.
 */
export function narrationText(s: Step): string {
  return s.narration.map((r) => r.text).join('');
}

/** Total number of steps across chapters. */
export const TOTAL_STEPS = CHAPTERS.reduce((n, c) => n + c.steps.length, 0);
