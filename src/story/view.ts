// Derives what is on screen from the app state: labels, highlighted nodes and edges, arcs, triangles, equations,
// caption, chapter tag and playground overlays. The 3D scene, the DOM mirror and the test probe all read this one
// function, so they always agree.

import { chainPoly, chainVector, isProduct } from '../domain/combine.ts';
import type { ChainOp, Poly } from '../domain/poly.ts';
import { RING, TRIANGLES, type NodeId, type PythagoreanTriangle } from '../domain/hexagon.ts';
import { nodeAt, type Vec } from '../domain/lattice.ts';
import { eq, equationSpeech, equationText, type Equation } from '../domain/mathAst.ts';
import { verifyEquation } from '../domain/verify.ts';
import { CHAPTERS, type Arc, type Edge, type LabelSet, type NarrationRun } from './chapters.ts';
import { explainChain, type ChainExplanation } from './explain.ts';
import type { AppState } from './reducer.ts';
import { chainExpr } from '../domain/combine.ts';
import { evalNode } from '../domain/evaluate.ts';
import { nodeValue, type ValueDisplay } from './values.ts';
import { triangleFocus, type TriangleFocus } from '../domain/rightTriangle.ts';

/** Everything the screen shows. */
export interface View {
  readonly mode: AppState['mode'];
  /** "• 02 / QUOTIENTS" or "• ▶ / PLAYGROUND". */
  readonly tag: string;
  readonly caption: readonly NarrationRun[];
  readonly labels: LabelSet;
  readonly build: 0 | 1 | 2 | 3;
  /** Highlighted nodes (empty = none emphasized, all drawn normally). */
  readonly nodes: readonly NodeId[];
  readonly edges: readonly Edge[];
  readonly arcs: readonly Arc[];
  readonly triangles: readonly PythagoreanTriangle['id'][];
  readonly equations: readonly Equation[];
  readonly bookletCallout: readonly number[];
  readonly note: string | null;
  /** Quiz choices when the step is a quiz, with the picked answer's correctness. */
  readonly quiz: { readonly picked: NodeId | null; readonly correct: boolean | null } | null;
  /** Playground overlays. */
  readonly playground: PlaygroundView | null;
  /** What the triangle picture-in-picture emphasizes for the identity on screen. */
  readonly focus: TriangleFocus;
  /** Step position for the DOM ("Step 2 of 4"). */
  readonly position: { readonly chapter: number; readonly step: number; readonly steps: number };
}

/** Playground-specific view. */
export interface PlaygroundView {
  readonly explanation: ChainExplanation | null;
  /** Vectors of the chain's partial results, starting at the center (for tip-to-tail arcs). */
  readonly path: readonly Vec[];
  /** The result node when on the hexagon, else null (the result is a ghost node at `result`). */
  readonly resultNode: NodeId | null;
  readonly result: Vec | null;
  readonly selected: NodeId | null;
  /** For sums: each term's lattice point and coefficient (empty for products, which draw as hops). */
  readonly terms: Poly;
  /** The sticky operator applied to each tapped corner. */
  readonly op: ChainOp;
  readonly triangle: PythagoreanTriangle | null;
  /** Pythagorean tile values for the selected triangle: [top-left², top-right²] and bottom², at θ. */
  readonly tiles: {
    readonly top: readonly [number | undefined, number | undefined];
    readonly bottom: number | undefined;
  } | null;
  readonly buildLeft: Equation['lhs'] | null;
  readonly verdict: AppState['playground']['verdict'];
}

/**
 * Builds the view for a state.
 * @param s - App state.
 * @returns The view.
 */
export function deriveView(s: AppState): View {
  if (s.mode === 'playground') return playgroundView(s);
  const chapter = CHAPTERS[s.chapter]!;
  const st = chapter.steps[s.step]!;
  const answer = s.quiz[st.id];
  return {
    mode: 'lesson',
    tag: `• ${chapter.number} / ${chapter.title.toUpperCase()}`,
    caption: st.narration,
    labels: st.labels,
    build: st.build ?? 3,
    nodes: st.nodes ?? [],
    edges: st.edges ?? [],
    arcs: st.arcs ?? [],
    triangles: st.triangles ?? [],
    equations: st.equations ?? [],
    bookletCallout: st.bookletCallout ?? [],
    note: st.note ?? null,
    quiz: st.quiz ? { picked: answer?.picked ?? null, correct: answer?.correct ?? null } : null,
    playground: null,
    focus: triangleFocus(st.nodes ?? [], st.triangles ?? []),
    position: { chapter: s.chapter, step: s.step, steps: chapter.steps.length },
  };
}

/**
 * Value of a node squared at θ (undefined at a pole).
 * @param n - Node.
 * @param theta - Angle.
 * @returns n(θ)².
 */
function squared(n: NodeId, theta: number): number | undefined {
  const v = evalNode(n, theta);
  return v === undefined ? undefined : v * v;
}

/**
 * The playground's view.
 * @param s - App state in playground mode.
 * @returns The view.
 */
function playgroundView(s: AppState): View {
  const pg = s.playground;
  const chain = pg.chain;
  const explanation = chain ? explainChain(chain, s.theta) : null;
  // Products draw as tip-to-tail hops; sums (+, −) instead mark each term's lattice point with its coefficient.
  const path: Vec[] = [];
  if (chain && isProduct(chain)) {
    path.push({ a: 0, b: 0 });
    for (let i = 0; i <= chain.steps.length; i++)
      path.push(chainVector({ first: chain.first, steps: chain.steps.slice(0, i) }));
  }
  const terms: Poly = chain && !isProduct(chain) ? chainPoly(chain) : [];
  const result = explanation?.result ?? null;
  // A selected triangle wins; otherwise the triangle whose identity the current step uses fills automatically.
  const triangle = TRIANGLES.find((t) => t.id === (pg.triangle ?? explanation?.triangle)) ?? null;
  const equations: Equation[] = [];
  if (pg.buildLeft) equations.push({ lhs: chainExpr(pg.buildLeft), rhs: chain ? chainExpr(chain) : null });
  else if (explanation) {
    equations.push(explanation.equation, ...explanation.equivalents);
    if (explanation.exactCheck) equations.push(explanation.exactCheck);
  }
  if (triangle) {
    const pyth = eq(
      {
        kind: 'sum',
        terms: triangle.top.map((n) => ({
          sign: 1 as const,
          expr:
            n === 'one'
              ? { kind: 'num' as const, value: 1 }
              : { kind: 'fn' as const, fn: n, power: 2, arg: 'θ' as const },
        })),
      },
      triangle.bottom === 'one' ? { kind: 'num', value: 1 } : { kind: 'fn', fn: triangle.bottom, power: 2, arg: 'θ' },
    );
    equations.push(pyth);
  }
  const caption: NarrationRun[] = explanation
    ? [{ text: explanation.ruleText, emphasis: true }, { text: '.' }]
    : [
        { text: 'Tap ' },
        { text: 'corners', emphasis: true },
        { text: ' to multiply them. Choose ÷, + or − to change what each tap does.' },
      ];
  const last = chain ? (chain.steps.length > 0 ? chain.steps[chain.steps.length - 1]!.node : chain.first) : null;
  return {
    mode: 'playground',
    tag: '• 07 / PLAYGROUND',
    caption,
    labels: 'all',
    build: 3,
    nodes: chain ? [chain.first, ...chain.steps.map((x) => x.node)] : [],
    edges: [],
    arcs: [],
    triangles: triangle ? [triangle.id] : [],
    equations,
    bookletCallout: [],
    note: null,
    quiz: null,
    playground: {
      explanation,
      path,
      terms,
      resultNode: result ? nodeAt(result) : null,
      result,
      selected: last,
      op: pg.op,
      triangle,
      tiles: triangle
        ? {
            top: [squared(triangle.top[0], s.theta), squared(triangle.top[1], s.theta)],
            bottom: squared(triangle.bottom, s.theta),
          }
        : null,
      buildLeft: pg.buildLeft ? chainExpr(pg.buildLeft) : null,
      verdict: pg.verdict,
    },
    focus: triangleFocus(
      chain
        ? [chain.first, ...chain.steps.map((x) => x.node), ...(result && nodeAt(result) ? [nodeAt(result)!] : [])]
        : [],
      triangle ? [triangle.id] : [],
    ),
    position: { chapter: CHAPTERS.length, step: 0, steps: 1 },
  };
}

/**
 * Plain-text equations of a view (tests and the DOM mirror).
 * @param v - View.
 * @returns One string per equation.
 */
export function equationTexts(v: View): string[] {
  return v.equations.map(equationText);
}

/**
 * Spoken equations of a view.
 * @param v - View.
 * @returns One sentence per equation.
 */
export function equationSpeeches(v: View): string[] {
  return v.equations.map(equationSpeech);
}

/**
 * Whether a lesson equation shown is a true identity (every lesson equation must be; tests check all steps).
 * @param q - Equation without placeholders.
 * @returns True when verified.
 */
export function isTrueEquation(q: Equation): boolean {
  return verifyEquation(q).verdict === 'true';
}

/**
 * Displayed value of each node at θ (exact alongside decimal at special angles), for value mode and the DOM mirror.
 * @param theta - Angle.
 * @returns Map node → display.
 */
export function nodeValues(theta: number): Readonly<Record<NodeId, ValueDisplay>> {
  const out = { one: nodeValue('one', theta) } as Record<NodeId, ValueDisplay>;
  for (const c of RING) out[c] = nodeValue(c, theta);
  return out;
}
